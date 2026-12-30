'use client';

import { useState } from 'react';
import { downloadsOpen } from '@/lib/gallery/policy';

type Api = (path: string, body?: unknown, tok?: string, method?: 'PATCH' | 'DELETE') => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const fmtLong = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The album's download date: clients (and guests) can download until the end of that day. Admins always can. */
export default function AlbumDownloads({ album, api, onSaved }: { album: { slug: string; downloadsUntil: string }; api: Api; onSaved: () => void }) {
  const [value, setValue] = useState(album.downloadsUntil);
  const [saved, setSaved] = useState(album.downloadsUntil);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [err, setErr] = useState('');
  const open = downloadsOpen(saved);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('saving');
    try {
      const { downloadsUntil } = await api(`/api/admin/albums/${encodeURIComponent(album.slug)}`, { downloadsUntil: value }, undefined, 'PATCH');
      setValue(downloadsUntil);
      setSaved(downloadsUntil);
      setState('saved');
      onSaved();
    } catch (x) {
      setErr((x as Error).message);
      setState('error');
    }
  };

  return (
    <form className="card up-clients up-dl" onSubmit={save}>
      <div className="field">
        <label htmlFor="dlu">Downloads until</label>
        <input
          className="input"
          id="dlu"
          type="date"
          required
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setState('idle');
          }}
        />
      </div>
      <button className="btn light sm" type="submit" disabled={state === 'saving' || !value}>
        {state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : 'Save'}
      </button>
      <p className="muted up-clients-note">
        <span className={`up-dl-state${open ? '' : ' ended'}`}>{open ? 'Open' : 'Ended'}</span>
        {open
          ? `Clients can download until the end of ${fmtLong(saved)}. After that the gallery stays viewable. `
          : `Downloads ended on ${fmtLong(saved)}. Clients can still view the gallery. Pick a later date to reopen downloads. `}
        {state === 'error' && <span className="up-err">{err}</span>}
      </p>
    </form>
  );
}
