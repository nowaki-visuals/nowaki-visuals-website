'use client';

import { useCallback, useEffect, useState } from 'react';

type Api = (path: string, body?: unknown, tok?: string, method?: 'PATCH' | 'DELETE') => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type AdminPhoto = { id: string; set: string; name: string; w: number; h: number; mb: number; thumb: string };

/** The selected album's photos: set the cover, move between sets, delete. Changes are live immediately. */
export default function AlbumPhotos({ slug, api, refresh, onChange }: { slug: string; api: Api; refresh: number; onChange: () => void }) {
  const [photos, setPhotos] = useState<AdminPhoto[]>([]);
  const [sets, setSets] = useState<string[]>([]);
  const [cover, setCover] = useState<string | null>(null);
  const [show, setShow] = useState<string>('all');
  const [confirm, setConfirm] = useState<string | null>(null); // photo id awaiting delete confirmation
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api(`/api/admin/albums/${encodeURIComponent(slug)}/photos`);
      setPhotos(d.photos);
      setSets(d.sets);
      setCover(d.coverPhotoId);
      setLoaded(true);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [api, slug]);

  useEffect(() => {
    setShow('all');
    setConfirm(null);
    setLoaded(false);
  }, [slug]);
  useEffect(() => {
    load();
  }, [load, refresh]);

  const act = async (id: string, fn: () => Promise<void>) => {
    setErr('');
    setBusy(id);
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
      await load();
    } finally {
      setBusy(null);
    }
  };

  const makeCover = (p: AdminPhoto) =>
    act(p.id, async () => {
      const d = await api(`/api/admin/photos/${p.id}`, { cover: true }, undefined, 'PATCH');
      setCover(d.coverPhotoId);
    });

  const move = (p: AdminPhoto, set: string) =>
    act(p.id, async () => {
      await api(`/api/admin/photos/${p.id}`, { set }, undefined, 'PATCH');
      setPhotos((list) => list.map((x) => (x.id === p.id ? { ...x, set } : x)));
    });

  const remove = (p: AdminPhoto) =>
    act(p.id, async () => {
      setConfirm(null);
      await api(`/api/admin/photos/${p.id}`, undefined, undefined, 'DELETE');
      setPhotos((list) => list.filter((x) => x.id !== p.id));
      await load(); // picks up a new cover if the deleted photo was the cover
      onChange();
    });

  const list = show === 'all' ? photos : photos.filter((p) => p.set === show);

  return (
    <section className="ap">
      <div className="ap-head">
        <div>
          <h2 className="h3">In this album</h2>
          <p className="muted">Changes go live straight away. The cover is the big photo at the top of the gallery.</p>
        </div>
        <div className="ap-tabs" role="tablist" aria-label="Filter by set">
          {['all', ...sets].map((s) => (
            <button key={s} role="tab" aria-selected={show === s} className={show === s ? 'on' : ''} onClick={() => setShow(s)}>
              {s === 'all' ? 'All' : s} <span>{s === 'all' ? photos.length : photos.filter((p) => p.set === s).length}</span>
            </button>
          ))}
        </div>
      </div>
      {err && <p className="up-err">{err}</p>}
      {loaded && list.length === 0 && <p className="muted ap-none">No photos here yet.</p>}
      <div className="ap-grid">
        {list.map((p) => {
          const isCover = p.id === cover;
          return (
            <figure className={`ap-card${busy === p.id ? ' busy' : ''}`} key={p.id}>
              <div className="ap-img ph">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.thumb} alt="" loading="lazy" />
                {isCover && confirm !== p.id && (
                  <span className="ap-badge">
                    <i className="bx bxs-star"></i>Cover
                  </span>
                )}
                {confirm === p.id && (
                  <div className="ap-confirm">
                    <b>Delete this photo?</b>
                    <span>It is removed from the gallery and storage. This can’t be undone.</span>
                    <div>
                      <button className="btn sm ap-yes" onClick={() => remove(p)}>
                        Delete
                      </button>
                      <button className="btn light sm" onClick={() => setConfirm(null)}>
                        Keep
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <figcaption>
                <div className="ap-name" title={p.name}>
                  {p.name}
                </div>
                <div className="ap-meta">
                  {p.w} × {p.h} · {p.mb} MB
                </div>
                <div className="ap-acts">
                  <select className="ap-move" value={p.set} onChange={(e) => move(p, e.target.value)} aria-label={`Set for ${p.name}`}>
                    {sets.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <button className="ap-btn" onClick={() => makeCover(p)} disabled={isCover} title={isCover ? 'This is the cover' : 'Use as the gallery cover'} aria-label={`Set ${p.name} as cover`}>
                    <i className={`bx ${isCover ? 'bxs-star' : 'bx-star'}`}></i>
                  </button>
                  <button className="ap-btn del" onClick={() => setConfirm(p.id)} title="Delete photo" aria-label={`Delete ${p.name}`}>
                    <i className="bx bx-trash"></i>
                  </button>
                </div>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}
