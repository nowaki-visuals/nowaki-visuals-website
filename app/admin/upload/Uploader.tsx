'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import GuestLink from '@/components/GuestLink';
import { downloadsOpen } from '@/lib/gallery/policy';
import AlbumDownloads from './AlbumDownloads';
import AlbumPhotos from './AlbumPhotos';

type Album = { id: string; slug: string; title: string; date: string; category: string; sets: string[]; photoCount: number; clients: string[]; lastUploadAt: string | null; downloadsUntil: string };
type Status = 'queued' | 'uploading' | 'processing' | 'done' | 'error';
/** Where a file goes is fixed when it is added, so changing the album/set mid-batch can't redirect it. */
type Target = { slug: string; title: string; set: string };
type Item = { uid: number; file: File; target: Target; status: Status; progress: number; error?: string; thumb?: string };

const PARALLEL = 3;
const LABEL: Record<Status, string> = { queued: 'Waiting', uploading: 'Uploading', processing: 'Resizing', done: 'Done', error: 'Failed' };

const splitEmails = (s: string) =>
  s
    .split(/[\s,;]+/)
    .map((e) => e.trim())
    .filter(Boolean);

/** Who can open the album: the client's email(s). They sign in with that address. */
function AlbumClients({ album, api, onSaved }: { album: Album; api: (path: string, body?: unknown, u?: unknown, method?: 'PATCH' | 'DELETE') => Promise<{ clients: string[] }>; onSaved: () => void }) {
  const [value, setValue] = useState(album.clients.join(', '));
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [err, setErr] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('saving');
    try {
      const { clients } = await api(`/api/admin/albums/${album.slug}`, { clients: splitEmails(value) }, undefined, 'PATCH');
      setValue(clients.join(', '));
      setState('saved');
      onSaved();
    } catch (x) {
      setErr((x as Error).message);
      setState('error');
    }
  };
  return (
    <form className="card up-clients" onSubmit={save}>
      <div className="field">
        <label htmlFor="cl">Who can open this album</label>
        <input
          className="input"
          id="cl"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setState('idle');
          }}
          placeholder="Client email(s), comma separated"
          inputMode="email"
        />
      </div>
      <button className="btn light sm" type="submit" disabled={state === 'saving'}>
        {state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : 'Save'}
      </button>
      <p className="muted up-clients-note">
        {album.clients.length === 0
          ? 'No one yet: only admins can see this gallery. '
          : 'They sign in with this email (a code is emailed to them) and see only their own albums. Removing an email also switches off the album’s guest link and replaces it. '}
        {state === 'error' && <span className="up-err">{err}</span>}
      </p>
    </form>
  );
}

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
  // Sign-in is Clerk's (cookie), so API calls need no password. Only admins reach this page.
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
    async (path: string, body?: unknown, _unused?: unknown, method?: 'PATCH' | 'DELETE') => {
      const r = await fetch(path, {
        method: method ?? (body === undefined ? 'GET' : 'POST'),
        headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(out.error || `Request failed (${r.status})`), { status: r.status });
      return out;
    },
    [],
  );

  const loadAlbums = useCallback(
    async () => {
      const { albums } = await api('/api/admin/albums');
      setAlbums(albums);
      return albums as Album[];
    },
    [api],
  );

  const start = async () => {
    setAuthErr('');
    try {
      const list = await loadAlbums();
      setAuthed(true);
      // /admin/upload?album=<slug> opens that album (links from the client list); ?new=1 opens the new-album form.
      const q = new URLSearchParams(window.location.search);
      const first = list.find((a) => a.slug === q.get('album')) ?? list[0];
      if (first) {
        setSlug((s) => s || first.slug);
        setSet((s) => s || first.sets[0] || '');
      }
      if (q.get('new') === '1') setCreating(true);
    } catch (e) {
      setAuthErr((e as Error).message);
    }
  };

  useEffect(() => {
    start();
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
      loadAlbums().catch(() => {});
      setRefresh((n) => n + 1);
    }
    wasBusy.current = busy;
  }, [busy, authed, loadAlbums]);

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
        clients: splitEmails(String(fd.get('clients') || '')),
      });
      await loadAlbums();
      setSlug(a.slug);
      setSet(a.sets[0]);
      setCreating(false);
    } catch (err) {
      setCreateErr((err as Error).message);
    }
  };

  if (!authed) {
    return (
      <div className="card up-auth rv">
        {authErr ? (
          <>
            <p className="up-err">{authErr}</p>
            <button className="btn light" type="button" onClick={start}>
              Try again
            </button>
          </>
        ) : (
          <p className="muted">Loading albums…</p>
        )}
      </div>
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
              window.history.replaceState(null, '', `/admin/upload?album=${encodeURIComponent(e.target.value)}`);
              setSet(albums.find((a) => a.slug === e.target.value)?.sets[0] || '');
            }}
          >
            {albums.length === 0 && <option value="">No albums yet</option>}
            {albums.map((a) => (
              <option key={a.id} value={a.slug}>
                {a.title} · {a.clients.length ? a.clients.join(', ') : 'no client yet'} · {a.photoCount} photo{a.photoCount === 1 ? '' : 's'}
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
          <div className="field">
            <label htmlFor="clients">Client email(s), comma separated</label>
            <input className="input" id="clients" name="clients" type="text" inputMode="email" placeholder="alex@example.com, sam@example.com" />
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

      {album && <AlbumClients key={album.slug} album={album} api={api} onSaved={() => loadAlbums().catch(() => {})} />}

      {album && <AlbumDownloads key={`dl-${album.slug}`} album={album} api={api} onSaved={() => loadAlbums().catch(() => {})} />}

      {album && (
        <GuestLink
          key={`gk-${album.slug}-${album.downloadsUntil}`}
          slug={album.slug}
          sets={album.sets}
          downloadsUntil={album.downloadsUntil}
          downloadsEnded={!downloadsOpen(album.downloadsUntil)}
        />
      )}

      {album && <AlbumPhotos slug={album.slug} api={api} refresh={refresh} onChange={() => loadAlbums().catch(() => {})} />}
    </div>
  );
}
