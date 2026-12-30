'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

type Row = { slug: string; title: string; date: string; category: string; clients: string[]; photoCount: number; lastUploadAt: string | null };

const day = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });

/** Every album with its client(s); type to filter by name, email, type or date. */
export default function ClientList({ albums }: { albums: Row[] }) {
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return albums;
    return albums.filter((a) => {
      const hay = [a.title, a.category, a.date, day(a.date), ...a.clients].join(' ').toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [albums, q]);

  return (
    <div className="cl">
      <div className="cl-search">
        <label className="cl-field">
          <i className="bx bx-search"></i>
          <input
          className="input"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by client name, email, album or date"
          aria-label="Search clients and albums"
          autoFocus
          />
        </label>
        <span className="cl-count">
          {shown.length} of {albums.length} album{albums.length === 1 ? '' : 's'}
        </span>
      </div>

      {albums.length === 0 ? (
        <p className="cl-empty">
          No albums yet. <Link href="/admin/upload?new=1">Create the first one</Link>.
        </p>
      ) : shown.length === 0 ? (
        <p className="cl-empty">Nothing matches “{q}”.</p>
      ) : (
        <ul className="cl-list">
          <li className="cl-row cl-head" aria-hidden="true">
            <div className="cl-main">
              <span>Album</span>
              <span>Client</span>
              <span>Photos</span>
              <span>Last upload</span>
            </div>
            <span></span>
          </li>
          {shown.map((a) => (
            <li key={a.slug} className="cl-row">
              <Link className="cl-main" href={`/admin/upload?album=${encodeURIComponent(a.slug)}`}>
                <span className="cl-title">
                  <b>{a.title}</b>
                  <small>
                    {a.category} · {day(a.date)}
                  </small>
                </span>
                <span className="cl-who">
                  {a.clients.length ? (
                    a.clients.map((c) => <span key={c}>{c}</span>)
                  ) : (
                    <em>No client yet</em>
                  )}
                </span>
                <span className="cl-num">{a.photoCount}</span>
                <span className="cl-last">{a.lastUploadAt ? day(a.lastUploadAt) : '—'}</span>
              </Link>
              <Link className="cl-view" href={`/gallery/${a.slug}`} target="_blank" aria-label={`View ${a.title} as the client sees it`}>
                View <i className="bx bx-link-external"></i>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
