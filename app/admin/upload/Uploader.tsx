'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import AlbumPhotos from './AlbumPhotos';

type Album = { id: string; slug: string; title: string; date: string; category: string; sets: string[]; photoCount: number };
type Status = 'queued' | 'uploading' | 'processing' | 'done' | 'error';
/** Where a file goes is fixed when it is added, so changing the album/set mid-batch can't redirect it. */
type Target = { slug: string; title: string; set: string };
type Item = { uid: number; file: File; target: Target; status: Status; progress: number; error?: string; thumb?: string };

const TOKEN_KEY = 'nowaki_admin_token';
const PARALLEL = 3;
const LABEL: Record<Status, string> = { queued: 'Waiting', uploading: 'Uploading', processing: 'Resizing', done: 'Done', error: 'Failed' };

/** PUT a file to a signed link with progress (fetch has no upload progress). */
function putWithProgress(url: string, file: File, type: string, onProgress: (p: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Storage refused the upload (${xhr.status})`)));
    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.send(file);
  });
}

export default function Uploader() {
  const [token, setToken] = useState('');
  const [authed, setAuthed] = useState(false);
  const [authErr, setAuthErr] = useState('');
  const [albums, setAlbums] = useState<Album[]>([]);
  const [slug, setSlug] = useState('');
  const [set, setSet] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [drag, setDrag] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createErr, setCreateErr] = useState('');
  const uid = useRef(0);
  const running = useRef(0);

  const [refresh, setRefresh] = useState(0); // bumps when the album's photos change
  const api = useCallback(
    async (path: string, body?: unknown, tok = token, method?: 'PATCH' | 'DELETE') => {
      const r = await fetch(path, {
        method: method ?? (body === undefined ? 'GET' : 'POST'),
        headers: { 'x-admin-token': tok, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(out.error || `Request failed (${r.status})`), { status: r.status });
      return out;
    },
    [token],
  );

  const loadAlbums = useCallback(
    async (tok: string) => {
      const { albums } = await api('/api/admin/albums', undefined, tok);
      setAlbums(albums);
      return albums as Album[];
    },
    [api],
  );

  const signIn = async (tok: string) => {
    setAuthErr('');
    try {
      const list = await loadAlbums(tok);
      setToken(tok);
      setAuthed(true);
      try {
        sessionStorage.setItem(TOKEN_KEY, tok);
      } catch {}
      if (list[0]) {
        setSlug((s) => s || list[0].slug);
        setSet((s) => s || list[0].sets[0] || '');
      }
    } catch (e) {
      setAuthErr((e as Error).message);
    }
  };

  useEffect(() => {
    let saved = '';
    try {
      saved = sessionStorage.getItem(TOKEN_KEY) || '';
    } catch {}
    if (saved) signIn(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const album = albums.find((a) => a.slug === slug);
  const update = (u: number, patch: Partial<Item>) => setItems((list) => list.map((i) => (i.uid === u ? { ...i, ...patch } : i)));

  // Upload queue: PARALLEL files at a time.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const pump = useCallback(() => {
    while (running.current < PARALLEL) {
      const next = itemsRef.current.find((i) => i.status === 'queued');
      if (!next) return;
      itemsRef.current = itemsRef.current.map((i) => (i.uid === next.uid ? { ...i, status: 'uploading' } : i));
      update(next.uid, { status: 'uploading' });
      running.current++;
      const target = next.target;
      (async () => {
        try {
          const f = next.file;
          const { uploads } = await api('/api/admin/uploads', { album: target.slug, files: [{ name: f.name, type: f.type, size: f.size }] });
          const u = uploads[0];
          if (u.error) throw new Error(u.error);
          await putWithProgress(u.url, f, u.contentType, (p) => update(next.uid, { progress: p }));
          update(next.uid, { status: 'processing', progress: 1 });
          const { photo } = await api('/api/admin/uploads/complete', { album: target.slug, photoId: u.photoId, contentType: u.contentType, name: f.name, set: target.set });
          update(next.uid, { status: 'done', thumb: photo.thumb });
        } catch (e) {
          update(next.uid, { status: 'error', error: (e as Error).message });
        } finally {
          running.current--;
          pump();
        }
      })();
    }
  }, [api]);

  useEffect(() => {
    if (items.some((i) => i.status === 'queued')) pump();
  }, [items, pump]);

  // Refresh photo counts once a batch finishes.
  const busy = items.some((i) => i.status === 'queued' || i.status === 'uploading' || i.status === 'processing');
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !busy && authed) {
      loadAlbums(token).catch(() => {});
      setRefresh((n) => n + 1);
    }
    wasBusy.current = busy;
  }, [busy, authed, loadAlbums, token]);

  const addFiles = (files: FileList | File[]) => {
    if (!album) return;
    const target = { slug: album.slug, title: album.title, set: set || album.sets[0] };
    const list = [...files].map((file) => ({ uid: ++uid.current, file, target, status: 'queued' as Status, progress: 0 }));
    setItems((cur) => [...cur, ...list]);
  };

  const createAlbum = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCreateErr('');
    const fd = new FormData(e.currentTarget);
    try {
      const { album: a } = await api('/api/admin/albums', {
        title: fd.get('title'),
        date: fd.get('date'),
        category: fd.get('category'),
        sets: String(fd.get('sets') || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      await loadAlbums(token);
      setSlug(a.slug);
      setSet(a.sets[0]);
      setCreating(false);
    } catch (err) {
      setCreateErr((err as Error).message);
    }
  };

  if (!authed) {
    return (
      <form
        className="card up-auth rv"
        onSubmit={(e) => {
          e.preventDefault();
          signIn(String(new FormData(e.currentTarget).get('token') || ''));
        }}
      >
        <div className="field">
          <label htmlFor="tok">Admin password</label>
          <input className="input" id="tok" name="token" type="password" autoComplete="current-password" required />
        </div>
        <button className="btn light" type="submit">
          Continue <i className="bx bx-right-arrow-alt" style={{ fontSize: 20 }}></i>
        </button>
        {authErr && <p className="up-err">{authErr}</p>}
      </form>
    );
  }

  const done = items.filter((i) => i.status === 'done').length;
  const failed = items.filter((i) => i.status === 'error').length;
  // "3 photos added to Album › Set", one line per destination, shown once the batch is finished.
  const summary = Object.values(
    items
      .filter((i) => i.status === 'done')
      .reduce<Record<string, { t: Target; n: number }>>((acc, i) => {
        const k = `${i.target.slug}\n${i.target.set}`;
        (acc[k] ||= { t: i.target, n: 0 }).n++;
        return acc;
      }, {}),
  );

  return (
    <div className="up">
      <div className="card up-target rv">
        <div className="field">
          <label htmlFor="alb">Album</label>
          <select
            className="input"
            id="alb"
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setSet(albums.find((a) => a.slug === e.target.value)?.sets[0] || '');
            }}
          >
            {albums.length === 0 && <option value="">No albums yet</option>}
            {albums.map((a) => (
              <option key={a.id} value={a.slug}>
                {a.title} · {a.photoCount} photos
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="set">Set</label>
          <select className="input" id="set" value={set} onChange={(e) => setSet(e.target.value)} disabled={!album}>
            {album?.sets.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="up-target-actions">
          <button className="btn ghost sm" type="button" onClick={() => setCreating((c) => !c)}>
            <i className={`bx ${creating ? 'bx-x' : 'bx-plus'}`}></i>
            {creating ? 'Cancel' : 'New album'}
          </button>
          {album && (
            <Link className="btn light sm" href={`/gallery/${album.slug}`} target="_blank">
              View gallery <i className="bx bx-link-external"></i>
            </Link>
          )}
        </div>
      </div>

      {creating && (
        <form className="card up-new" onSubmit={createAlbum}>
          <div className="field">
            <label htmlFor="t">Title</label>
            <input className="input" id="t" name="title" required placeholder="Alex & Sam’s Wedding" />
          </div>
          <div className="field">
            <label htmlFor="dt">Event date</label>
            <input className="input" id="dt" name="date" type="date" required />
          </div>
          <div className="field">
            <label htmlFor="cat">Category</label>
            <input className="input" id="cat" name="category" placeholder="Wedding" />
          </div>
          <div className="field">
            <label htmlFor="sets">Sets (comma separated)</label>
            <input className="input" id="sets" name="sets" placeholder="Ceremony, Portraits, Reception" />
          </div>
          <div className="up-new-foot">
            {createErr && <p className="up-err">{createErr}</p>}
            <button className="btn light" type="submit">
              Create album
            </button>
          </div>
        </form>
      )}

      <label
        className={`up-drop${drag ? ' over' : ''}${album ? '' : ' off'}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          if (album) addFiles(e.dataTransfer.files);
        }}
      >
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/tiff"
          disabled={!album}
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <span className="circle-btn outline">
          <i className="bx bx-cloud-upload"></i>
        </span>
        <b>{album ? 'Drop photos here, or click to choose' : 'Create an album first'}</b>
        <span className="muted">JPEG, PNG, WebP or TIFF · up to 100 MB each · {album ? `into ${album.title} › ${set}` : ''}</span>
      </label>

      {items.length > 0 && (
        <div className="up-list">
          <div className="up-list-head">
            <b>
              {done} / {items.length} done
            </b>
            {!busy && (
              <button className="btn ghost sm" type="button" onClick={() => setItems([])}>
                Clear list
              </button>
            )}
          </div>
          {!busy && (summary.length > 0 || failed > 0) && (
            <div className="up-summary" role="status">
              {summary.map(({ t, n }) => (
                <div key={t.slug + t.set}>
                  <i className="bx bx-check-circle"></i>
                  <span>
                    <b>
                      {n} photo{n === 1 ? '' : 's'} added
                    </b>{' '}
                    to {t.title} › {t.set}. Already live in the gallery, nothing else to save.
                  </span>
                  <Link href={`/gallery/${t.slug}`} target="_blank">
                    View gallery <i className="bx bx-right-arrow-alt"></i>
                  </Link>
                </div>
              ))}
              {failed > 0 && (
                <div className="bad">
                  <i className="bx bx-error-circle"></i>
                  <span>
                    <b>
                      {failed} file{failed === 1 ? '' : 's'} failed
                    </b>{' '}
                    and {failed === 1 ? 'was' : 'were'} not added. The reason is shown next to each one below.
                  </span>
                </div>
              )}
            </div>
          )}
          {items.map((i) => (
            <div className={`up-row ${i.status}`} key={i.uid}>
              <div className="up-thumb ph">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {i.thumb && <img src={i.thumb} alt="" />}
              </div>
              <div className="up-meta">
                <div className="up-name">{i.file.name}</div>
                <div className="up-bar">
                  <span style={{ transform: `scaleX(${i.status === 'done' ? 1 : i.progress})` }}></span>
                </div>
                {i.error && <div className="up-err">{i.error}</div>}
              </div>
              <span className="up-status">
                {i.status === 'processing' && <i className="bx bx-loader-alt bx-spin"></i>}
                {i.status === 'done' && <i className="bx bx-check"></i>}
                {LABEL[i.status]}
                {i.status === 'uploading' && ` ${Math.round(i.progress * 100)}%`}
              </span>
            </div>
          ))}
        </div>
      )}

      {album && <AlbumPhotos slug={album.slug} api={api} refresh={refresh} onChange={() => loadAlbums(token).catch(() => {})} />}
    </div>
  );
}
