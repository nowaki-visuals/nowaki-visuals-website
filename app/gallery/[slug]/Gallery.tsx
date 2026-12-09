'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { GalleryPhoto, GalleryView } from '@/lib/gallery/view';
import DownloadAll from './DownloadAll';
import Viewer from './Viewer';

type Filter = { kind: 'all' } | { kind: 'set'; set: string } | { kind: 'favs' };

const fmtDate = (iso: string) =>
  new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC' });
const fmtLong = (iso: string) =>
  new Date(iso + 'T00:00:00Z').toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const pad = (n: number) => String(n).padStart(2, '0');

/** Images fade in once loaded. Also catches images that finished loading before React hydrated. */
export function markLoaded(el: HTMLImageElement | null) {
  if (el && el.complete && el.naturalWidth) el.classList.add('ld');
}
const onImgLoad = (e: React.SyntheticEvent<HTMLImageElement>) => e.currentTarget.classList.add('ld');

/** Favourites are kept in this browser for now. TODO(gallery): store per client in the database. */
function useFavourites(albumId: string) {
  const key = `nowaki_favs_${albumId}`;
  const [favs, setFavs] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      setFavs(new Set(JSON.parse(localStorage.getItem(key) || '[]')));
    } catch {}
  }, [key]);
  const toggle = useCallback(
    (id: string) =>
      setFavs((cur) => {
        const next = new Set(cur);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        try {
          localStorage.setItem(key, JSON.stringify([...next]));
        } catch {}
        return next;
      }),
    [key],
  );
  return { favs, toggle };
}

export default function Gallery({ view }: { view: GalleryView }) {
  const { favs, toggle } = useFavourites(view.id);
  const [filter, setFilter] = useState<Filter>({ kind: 'all' });
  const [open, setOpen] = useState<{ list: GalleryPhoto[]; index: number } | null>(null);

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
                {total} photos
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
        <h2 className="h1 rv">Your photos are ready.</h2>
        <div className="rv d1">
          <p className="lede">
            {total} photos, edited and ready to keep. Tap the heart to save your favourites. Every photo can be downloaded at web size or in full
            resolution until <b style={{ color: 'var(--fg)' }}>{fmtLong(view.availableUntil)}</b>.
          </p>
        </div>
      </section>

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
            {total > 0 && <DownloadAll view={view} slug={view.slug} favs={favs} currentSet={filter.kind === 'set' ? filter.set : null} />}
            <button
            className={`gl-favs${filter.kind === 'favs' ? ' on' : ''}`}
            aria-pressed={filter.kind === 'favs'}
            onClick={() => choose(filter.kind === 'favs' ? { kind: 'all' } : { kind: 'favs' })}
          >
            <i className={`bx ${favs.size ? 'bxs-heart' : 'bx-heart'}`}></i>
            <span className="gl-favs-label">Favourites</span>
            <span className="gl-favs-n">{favs.size}</span>
          </button>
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
              <span className="gl-set-n">{g.photos.length} photos</span>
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
                  <Tile key={p.id} p={p} i={i} fav={favs.has(p.id)} onFav={() => toggle(p.id)} onOpen={() => setOpen({ list: visible, index: visible.indexOf(p) })} />
                ))}
              </div>
            )}
          </section>
        ))}

        {total > 0 && (
          <section className="wrap gl-end center">
            <div className="rv">
              <h2 className="h2">That’s all {total} photos.</h2>
              <p className="lede">Thank you for having us at your event.</p>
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

      {open && (
        <Viewer
          list={open.list}
          start={open.index}
          favs={favs}
          onFav={toggle}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

function Tile({ p, i, fav, onFav, onOpen }: { p: GalleryPhoto; i: number; fav: boolean; onFav: () => void; onOpen: () => void }) {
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
        />
        <button className="gl-open" onClick={onOpen} aria-label={`Open photo ${i + 1}`}></button>
        <div className="gl-acts">
          <a className="gl-act gl-dl" href={p.download.web} aria-label="Download web size" title="Download (web size)">
            <i className="bx bx-download"></i>
          </a>
          <button className={`gl-act gl-heart${fav ? ' on' : ''}`} onClick={onFav} aria-pressed={fav} aria-label={fav ? 'Remove from favourites' : 'Add to favourites'}>
            <i className={`bx ${fav ? 'bxs-heart' : 'bx-heart'}`}></i>
          </button>
        </div>
      </div>
    </div>
  );
}
