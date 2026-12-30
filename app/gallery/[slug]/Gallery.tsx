'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GalleryPhoto, GalleryView } from '@/lib/gallery/view';
import DownloadAll from './DownloadAll';
import { freshDownload, useFreshLinks, type FreshLinks } from './fresh';
import GuestLink from '@/components/GuestLink';
import Viewer from './Viewer';

type Filter = { kind: 'all' } | { kind: 'set'; set: string } | { kind: 'favs' };

const fmtDate = (iso: string) =>
  new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC' });
const fmtLong = (iso: string) =>
  new Date(iso + 'T00:00:00Z').toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const pad = (n: number) => String(n).padStart(2, '0');
const nPhotos = (n: number) => `${n} photo${n === 1 ? '' : 's'}`;

/** Images fade in once loaded. Also catches images that finished loading before React hydrated. */
export function markLoaded(el: HTMLImageElement | null) {
  if (el && el.complete && el.naturalWidth) el.classList.add('ld');
}
const onImgLoad = (e: React.SyntheticEvent<HTMLImageElement>) => e.currentTarget.classList.add('ld');

/**
 * Favourites are saved to the client's account, so they follow them across devices.
 * The heart changes at once; the server is told in the background (per photo, latest state wins). If saving
 * fails, the list is reloaded from the server so the page never shows something that wasn't saved.
 */
function useFavourites(slug: string, albumId: string, initial: string[], enabled: boolean) {
  const base = `/api/gallery/${encodeURIComponent(slug)}/favourites`;
  const [favs, setFavsState] = useState<Set<string>>(() => new Set(initial));
  const [error, setError] = useState('');
  const current = useRef(favs);
  const busy = useRef(0);
  const failed = useRef(false);

  const setFavs = useCallback((next: Set<string>) => {
    current.current = next;
    setFavsState(next);
  }, []);

  const reload = useCallback(async () => {
    const r = await fetch(base, { cache: 'no-store' }).catch(() => null);
    if (r?.ok && busy.current === 0) setFavs(new Set((await r.json()).ids));
  }, [base, setFavs]);

  // Favourites saved in this browser before they moved to the account: add them once, then forget them here.
  useEffect(() => {
    if (!enabled) return;
    const key = `nowaki_favs_${albumId}`;
    let old: unknown;
    try {
      old = JSON.parse(localStorage.getItem(key) || 'null');
    } catch {}
    if (old === null) return;
    if (!Array.isArray(old) || old.length === 0) {
      localStorage.removeItem(key);
      return;
    }
    fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ photoIds: old }) })
      .then(async (r) => {
        if (!r.ok) return;
        const { ids } = (await r.json()) as { ids: string[] };
        localStorage.removeItem(key);
        if (busy.current === 0) setFavs(new Set(ids));
      })
      .catch(() => {});
  }, [albumId, base, setFavs, enabled]);

  // Back on this tab (maybe after favouriting on another device): pick up changes.
  useEffect(() => {
    if (!enabled) return;
    const onShow = () => document.visibilityState === 'visible' && busy.current === 0 && reload();
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [reload, enabled]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(''), 5000);
    return () => clearTimeout(t);
  }, [error]);

  // Latest wanted state per photo. One request per photo at a time; quick repeated taps only send
  // the final state once the request in flight is done.
  const wanted = useRef(new Map<string, boolean>());
  const sending = useRef(new Set<string>());

  const send = useCallback(
    async (id: string) => {
      if (sending.current.has(id)) return;
      sending.current.add(id);
      busy.current++;
      let sent: boolean | undefined;
      try {
        while (wanted.current.has(id) && wanted.current.get(id) !== sent) {
          const on = wanted.current.get(id)!;
          const r = await fetch(`${base}/${encodeURIComponent(id)}`, { method: on ? 'PUT' : 'DELETE', keepalive: true });
          if (!r.ok) throw new Error(String(r.status));
          sent = on;
        }
      } catch {
        failed.current = true;
        setError('Couldn’t save your favourite. Check your connection and try again.');
      } finally {
        wanted.current.delete(id);
        sending.current.delete(id);
        if (--busy.current === 0 && failed.current) {
          failed.current = false;
          reload();
        }
      }
    },
    [base, reload],
  );

  const toggle = useCallback(
    (id: string) => {
      const on = !current.current.has(id);
      const next = new Set(current.current);
      if (on) next.add(id);
      else next.delete(id);
      setFavs(next);
      wanted.current.set(id, on);
      send(id);
    },
    [send, setFavs],
  );
  return { favs, toggle, error };
}

/** `guestToken`: opened through the guest link (no favourites, no client controls). */
export default function Gallery({ view, favourites, guestToken }: { view: GalleryView; favourites: string[]; guestToken?: string }) {
  const guest = view.viewer === 'guest';
  const { favs, toggle, error: favError } = useFavourites(view.slug, view.id, favourites, !guest);
  const [sharing, setSharing] = useState(false);
  const [filter, setFilter] = useState<Filter>({ kind: 'all' });
  const [open, setOpen] = useState<{ list: GalleryPhoto[]; index: number } | null>(null);
  const fresh = useFreshLinks(view);

  const favList = useMemo(() => view.photos.filter((p) => favs.has(p.id)), [view.photos, favs]);
  const groups = useMemo(() => {
    if (filter.kind === 'favs') return [{ title: 'Favourites', photos: favList }];
    const sets = filter.kind === 'set' ? [filter.set] : view.sets;
    return sets.map((s) => ({ title: s, photos: view.photos.filter((p) => p.set === s) }));
  }, [filter, favList, view]);
  // The viewer browses everything currently shown, across sets, in on-screen order.
  const visible = useMemo(() => groups.flatMap((g) => g.photos), [groups]);

  const goToGrid = () => document.getElementById('gallery')?.scrollIntoView({ behavior: 'smooth' });
  const choose = (f: Filter) => {
    setFilter(f);
    // Bring the top of the grid under the sticky bar when switching views from further down.
    const g = document.getElementById('gallery');
    if (g && g.getBoundingClientRect().top < 0) g.scrollIntoView({ behavior: 'smooth' });
  };

  const cover = view.cover;
  const total = view.photos.length;
  const downloadsUrl = `/api/gallery/${encodeURIComponent(view.slug)}/downloads${guest && guestToken ? `?g=${encodeURIComponent(guestToken)}` : ''}`;
  // The open viewer shows the latest copy of each photo, so refreshed links reach it too.
  const byId = useMemo(() => new Map(view.photos.map((p) => [p.id, p])), [view.photos]);
  const openList = useMemo(() => open?.list.map((p) => byId.get(p.id) ?? p) ?? [], [open, byId]);

  return (
    <>
      {/* COVER */}
      <section className="gl-cover" data-screen-label="01 Gallery Cover">
        <div className="gl-cover-img ph">
          {cover && (
            <>
              <span className="gl-blur" style={{ backgroundImage: `url(${cover.blur})` }}></span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="gl-img"
                src={cover.lg.url}
                srcSet={`${cover.md.url} ${cover.md.w}w, ${cover.lg.url} ${cover.lg.w}w`}
                sizes="100vw"
                alt=""
                fetchPriority="high"
                ref={markLoaded}
                onLoad={onImgLoad}
                onError={fresh.onImgError}
              />
            </>
          )}
        </div>
        <div className="gl-cover-in">
          <div>
            <div className="gl-eyebrow rv">
              <i className="bx bxs-lock-alt"></i>Private gallery
            </div>
            <h1 className="rv d1">{view.title}</h1>
            <div className="chips rv d2">
              <span className="chip">
                <i className="bx bxs-calendar-event"></i>
                {fmtDate(view.date)}
              </span>
              <span className="chip">
                <i className="bx bxs-map"></i>
                {view.category}
              </span>
              <span className="chip">
                <i className="bx bxs-image"></i>
                {nPhotos(total)}
              </span>
            </div>
          </div>
          <button className="gl-down rv d3" onClick={goToGrid} aria-label="View gallery">
            <i className="bx bx-chevron-down"></i>
          </button>
        </div>
      </section>

      {/* INTRO */}
      <section className="wrap gl-intro" data-screen-label="02 Intro">
        <h2 className="h1 rv">{guest ? 'Shared with you.' : 'Your photos are ready.'}</h2>
        <div className="rv d1">
          {guest ? (
            <p className="lede">
              {nPhotos(total)}, shared with you. Tap any photo to see it full screen.
              {view.downloads !== 'none' && (
                <>
                  {' '}
                  You can download them {view.downloads === 'full' ? 'at web size or in full resolution' : 'at web size'} until{' '}
                  <b style={{ color: 'var(--fg)' }}>{fmtLong(view.downloadsUntil)}</b>.
                </>
              )}
            </p>
          ) : (
            <p className="lede">
              {nPhotos(total)}, edited and ready to keep. Tap the heart to save your favourites.
              {!view.downloadsEnded && (
                <>
                  {' '}
                  Every photo can be downloaded at web size or in full resolution until <b style={{ color: 'var(--fg)' }}>{fmtLong(view.downloadsUntil)}</b>.
                </>
              )}
            </p>
          )}
          {view.downloadsEnded && view.guestPermission !== 'view' && <DownloadsEnded view={view} />}
          {!guest && (
            <div className="btn-row gl-intro-acts">
              <button className={`btn light sm${sharing ? ' on' : ''}`} onClick={() => setSharing((x) => !x)} aria-expanded={sharing} aria-controls="guest-link">
                <i className={`bx ${sharing ? 'bx-x' : 'bx-share-alt'}`}></i>
                {sharing ? 'Close' : 'Share with guests'}
              </button>
            </div>
          )}
        </div>
      </section>

      {!guest && sharing && (
        <div className="wrap gl-share" id="guest-link">
          <GuestLink slug={view.slug} sets={view.sets} downloadsUntil={view.downloadsUntil} downloadsEnded={view.downloadsEnded} />
        </div>
      )}

      {/* STICKY BAR */}
      <div className="gl-bar">
        <div className="wrap gl-bar-in">
          <div className="gl-tabs" role="tablist" aria-label="Photo sets">
            <button role="tab" aria-selected={filter.kind === 'all'} className={filter.kind === 'all' ? 'on' : ''} onClick={() => choose({ kind: 'all' })}>
              All <span>{total}</span>
            </button>
            {view.sets.map((s) => (
              <button
                key={s}
                role="tab"
                aria-selected={filter.kind === 'set' && filter.set === s}
                className={filter.kind === 'set' && filter.set === s ? 'on' : ''}
                onClick={() => choose({ kind: 'set', set: s })}
              >
                {s} <span>{view.photos.filter((p) => p.set === s).length}</span>
              </button>
            ))}
          </div>
          <div className="gl-bar-right">
            {total > 0 && view.downloads !== 'none' && (
              <DownloadAll view={view} downloadsUrl={downloadsUrl} favs={favs} currentSet={filter.kind === 'set' ? filter.set : null} />
            )}
            {!guest && (
              <button
                className={`gl-favs${filter.kind === 'favs' ? ' on' : ''}`}
                aria-pressed={filter.kind === 'favs'}
                onClick={() => choose(filter.kind === 'favs' ? { kind: 'all' } : { kind: 'favs' })}
              >
                <i className={`bx ${favs.size ? 'bxs-heart' : 'bx-heart'}`}></i>
                <span className="gl-favs-label">Favourites</span>
                <span className="gl-favs-n">{favs.size}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* GRID */}
      <div id="gallery" className="gl-body">
        {total === 0 && (
          <div className="wrap gl-empty">
            <span className="circle-btn outline">
              <i className="bx bx-image"></i>
            </span>
            <h2 className="h3">Photos are on their way.</h2>
            <p className="muted">We’ll let you know as soon as your gallery is ready.</p>
          </div>
        )}
        {groups.map((g, gi) => (
          <section className="wrap gl-set" key={`${filter.kind}-${g.title}`} data-screen-label={`Set ${g.title}`}>
            <div className="gl-set-head rv">
              <div>
                {filter.kind === 'all' && view.sets.length > 1 && (
                  <div className="counter">
                    <b>{pad(gi + 1)}</b>
                    <b>{pad(groups.length)}</b>
                  </div>
                )}
                <h2 className="h2">{g.title}</h2>
              </div>
              <span className="gl-set-n">{nPhotos(g.photos.length)}</span>
            </div>
            {g.photos.length === 0 ? (
              <div className="gl-empty small">
                <span className="circle-btn outline">
                  <i className="bx bx-heart"></i>
                </span>
                <p className="muted">Tap the heart on any photo to save it here.</p>
              </div>
            ) : (
              <div className="gl-grid">
                {g.photos.map((p, i) => (
                  <Tile
                    key={p.id}
                    p={p}
                    i={i}
                    fav={favs.has(p.id)}
                    onFav={guest ? undefined : () => toggle(p.id)}
                    onOpen={() => setOpen({ list: visible, index: visible.indexOf(p) })}
                    fresh={fresh}
                    downloadsUrl={downloadsUrl}
                  />
                ))}
              </div>
            )}
          </section>
        ))}

        {total > 0 && (
          <section className="wrap gl-end center">
            <div className="rv">
              <h2 className="h2">{total === 1 ? 'That’s the one photo.' : `That’s all ${total} photos.`}</h2>
              <p className="lede">{guest ? 'Photos by nowaki visuals.' : 'Thank you for having us at your event.'}</p>
              <div className="btn-row">
                <button className="btn light" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
                  <i className="bx bx-up-arrow-alt"></i>Back to top
                </button>
                <Link className="btn" href="/contact?src=gallery">
                  Book your next event
                </Link>
              </div>
            </div>
          </section>
        )}
      </div>

      {favError && (
        <div className="gl-toast" role="alert">
          <i className="bx bx-error-circle"></i>
          {favError}
        </div>
      )}

      {open && (
        <Viewer
          list={openList}
          start={open.index}
          favs={favs}
          onFav={guest ? undefined : toggle}
          onClose={() => setOpen(null)}
          fresh={fresh}
          downloadsUrl={downloadsUrl}
        />
      )}
    </>
  );
}

/** After the download date: viewing still works, downloads don't (except for admins). */
function DownloadsEnded({ view }: { view: GalleryView }) {
  return (
    <p className="gl-ended">
      <i className="bx bx-time-five"></i>
      {view.viewer === 'guest' ? (
        <span>
          Downloads ended on <b>{fmtLong(view.downloadsUntil)}</b>.
        </span>
      ) : view.viewer === 'admin' ? (
        <span>
          Downloads ended for clients on <b>{fmtLong(view.downloadsUntil)}</b>. As an admin you can still download.
        </span>
      ) : (
        <span>
          Downloads ended on <b>{fmtLong(view.downloadsUntil)}</b>. <Link href="/contact?src=gallery">Contact nowaki visuals</Link> to extend.
        </span>
      )}
    </p>
  );
}

function Tile({ p, i, fav, onFav, onOpen, fresh, downloadsUrl }: { p: GalleryPhoto; i: number; fav: boolean; onFav?: () => void; onOpen: () => void; fresh: FreshLinks; downloadsUrl: string }) {
  const ar = p.w / p.h;
  return (
    // Justified rows without JavaScript: each tile grows in proportion to its aspect ratio, so
    // every photo in a row ends up the same height. The size is known before the image loads.
    // className must stay constant: React rewriting it would drop the reveal's `.in` class.
    <div className="gl-item rv" style={{ flexGrow: ar * 100, flexBasis: `calc(${ar.toFixed(4)} * var(--h))`, transitionDelay: `${(i % 4) * 0.06}s` }}>
      <span className="gl-pad" style={{ paddingBottom: `${(100 / ar).toFixed(4)}%` }}></span>
      <div className="gl-tile">
        <span className="gl-blur" style={{ backgroundImage: `url(${p.blur})` }}></span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="gl-img"
          src={p.sm.url}
          srcSet={`${p.sm.url} ${p.sm.w}w, ${p.md.url} ${p.md.w}w`}
          sizes={`(max-width: 720px) ${Math.ceil(ar * 260)}px, ${Math.ceil(ar * 500)}px`}
          alt=""
          loading="lazy"
          decoding="async"
          ref={markLoaded}
          onLoad={onImgLoad}
          onError={fresh.onImgError}
        />
        <button className="gl-open" onClick={onOpen} aria-label={`Open photo ${i + 1}`}></button>
        <div className="gl-acts">
          {p.download.web && (
            <a className="gl-act gl-dl" href={p.download.web} onClick={freshDownload(fresh, downloadsUrl, p.id, 'web')} aria-label="Download web size" title="Download (web size)">
              <i className="bx bx-download"></i>
            </a>
          )}
          {onFav && (
            <button className={`gl-act gl-heart${fav ? ' on' : ''}`} onClick={onFav} aria-pressed={fav} aria-label={fav ? 'Remove from favourites' : 'Add to favourites'}>
              <i className={`bx ${fav ? 'bxs-heart' : 'bx-heart'}`}></i>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
