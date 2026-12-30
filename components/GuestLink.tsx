'use client';

import { useCallback, useEffect, useState } from 'react';
import type { GuestPermission } from '@/lib/gallery/policy';
import './guest-link.css';

type Link = { enabled: boolean; permission: GuestPermission; sets: string[]; issuedAt: string };

const OPTIONS: { value: GuestPermission; label: string; hint: string }[] = [
  { value: 'view', label: 'View only', hint: 'Guests can look, not download.' },
  { value: 'web', label: 'Web size', hint: 'Guests can download smaller JPEGs, for sharing.' },
  { value: 'full', label: 'Full resolution', hint: 'Guests can download the original files (and web size).' },
];

const fmtLong = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * The guest link is only shown when it is made (only a hash is stored on the server), so this
 * browser remembers it to show it again. Another device, or after a reset, gets a fresh one with "Reset link".
 */
const memoryKey = (albumId: string) => `nowaki_guest_${albumId}`;
function remembered(albumId: string, issuedAt: string): string | null {
  try {
    const m = JSON.parse(localStorage.getItem(memoryKey(albumId)) || 'null') as { token?: string; issuedAt?: string } | null;
    if (m?.token && m.issuedAt === issuedAt) return m.token;
    if (m) localStorage.removeItem(memoryKey(albumId));
  } catch {}
  return null;
}
function remember(albumId: string, token: string, issuedAt: string) {
  try {
    localStorage.setItem(memoryKey(albumId), JSON.stringify({ token, issuedAt }));
  } catch {}
}

/** Guest link settings for an album: on/off, what guests can do, which sets, reset. Used by the client (gallery page) and admins. */
export default function GuestLink({
  slug,
  albumId,
  sets,
  downloadsUntil,
  downloadsEnded,
}: {
  slug: string;
  albumId: string;
  sets: string[];
  downloadsUntil: string;
  downloadsEnded: boolean;
}) {
  const api = `/api/gallery/${encodeURIComponent(slug)}/guest-link`;
  const [link, setLink] = useState<Link | null | undefined>(undefined); // undefined = loading
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [copied, setCopied] = useState(false);

  const got = useCallback(
    (d: { link: Link | null; token?: string }) => {
      setLink(d.link);
      if (d.link && d.token) {
        remember(albumId, d.token, d.link.issuedAt);
        setToken(d.token);
      } else if (d.link) setToken(remembered(albumId, d.link.issuedAt));
    },
    [albumId],
  );

  useEffect(() => {
    fetch(api, { cache: 'no-store' })
      .then(async (r) => (r.ok ? got(await r.json()) : setErr('Couldn’t load the guest link.')))
      .catch(() => setErr('Couldn’t load the guest link.'));
  }, [api, got]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(''), 2500);
    return () => clearTimeout(t);
  }, [note]);

  const send = async (path: string, method: 'PATCH' | 'POST', body?: unknown, done = 'Saved') => {
    setBusy(true);
    setErr('');
    try {
      const r = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(out.error || `Couldn’t save (${r.status}).`);
      got(out);
      setNote(done);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const change = (c: Partial<Link>, done?: string) => send(api, 'PATCH', c, done);

  const url = token ? `${window.location.origin}/gallery/${slug}?g=${token}` : '';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErr('Couldn’t copy. Select the link and copy it yourself.');
    }
  };

  const on = !!link?.enabled;
  const allSets = !link || link.sets.length === 0;
  const toggleSet = (s: string) => {
    if (!link) return;
    // From "All sets", picking a set means "only this one"; after that, sets are added and removed.
    const current = allSets ? [] : link.sets.filter((x) => sets.includes(x));
    const next = current.includes(s) ? current.filter((x) => x !== s) : sets.filter((x) => x === s || current.includes(x));
    if (next.length === 0) return setErr('Guests need at least one set. Choose “All sets” to show everything.');
    change({ sets: next.length === sets.length ? [] : next });
  };

  return (
    <section className="gk" aria-label="Guest link">
      <div className="gk-head">
        <div>
          <h3 className="h3">Guest link</h3>
          <p className="muted">Share the gallery with family and friends. Guests don’t sign in and can’t see favourites.</p>
        </div>
        <button
          type="button"
          className={`gk-switch${on ? ' on' : ''}`}
          role="switch"
          aria-checked={on}
          disabled={busy || link === undefined}
          onClick={() => change({ enabled: !on }, on ? 'Guest link turned off' : 'Guest link turned on')}
        >
          <span className="gk-knob"></span>
          {on ? 'On' : 'Off'}
        </button>
      </div>

      {on && link && (
        <div className="gk-body">
          <div className="gk-row">
            <span className="gk-label">Link</span>
            {token ? (
              <div className="gk-link">
                <input className="input" readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Guest link" />
                <button type="button" className="btn light sm" onClick={copy}>
                  <i className={`bx ${copied ? 'bx-check' : 'bx-copy'}`}></i>
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            ) : (
              <p className="gk-hint">For safety the link is only shown on the device where it was made. Reset it to get a new link to copy here.</p>
            )}
          </div>

          <div className="gk-row">
            <span className="gk-label">Guests can</span>
            <div className="gk-seg" role="radiogroup" aria-label="What guests can do">
              {OPTIONS.map((o) => (
                <button key={o.value} type="button" role="radio" aria-checked={link.permission === o.value} className={link.permission === o.value ? 'on' : ''} disabled={busy} onClick={() => change({ permission: o.value })}>
                  {o.label}
                </button>
              ))}
            </div>
            <p className="gk-hint">
              {OPTIONS.find((o) => o.value === link.permission)?.hint}
              {link.permission !== 'view' && (downloadsEnded ? ` Downloads ended on ${fmtLong(downloadsUntil)}, so guests can only view.` : ` Until ${fmtLong(downloadsUntil)}.`)}
            </p>
          </div>

          {sets.length > 1 && (
            <div className="gk-row">
              <span className="gk-label">Sets guests see</span>
              <div className="gk-sets">
                <button type="button" className={allSets ? 'on' : ''} aria-pressed={allSets} disabled={busy} onClick={() => !allSets && change({ sets: [] })}>
                  All sets
                </button>
                {sets.map((s) => {
                  const shown = !allSets && link.sets.includes(s);
                  return (
                    <button key={s} type="button" className={shown ? 'on' : ''} aria-pressed={shown} disabled={busy} onClick={() => toggleSet(s)}>
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="gk-row gk-reset">
            {confirmReset ? (
              <div className="gk-confirm" role="group" aria-label="Confirm reset">
                <span>The old link stops working straight away.</span>
                <button
                  type="button"
                  className="btn sm gk-yes"
                  disabled={busy}
                  onClick={async () => {
                    setConfirmReset(false);
                    await send(`${api}/reset`, 'POST', undefined, 'New link made');
                  }}
                >
                  Reset link
                </button>
                <button type="button" className="btn ghost sm" onClick={() => setConfirmReset(false)}>
                  Cancel
                </button>
              </div>
            ) : (
              <button type="button" className="btn ghost sm" disabled={busy} onClick={() => setConfirmReset(true)}>
                <i className="bx bx-refresh"></i>Reset link
              </button>
            )}
          </div>
        </div>
      )}

      <p className="gk-status" role="status" aria-live="polite">
        {err ? <span className="gk-err">{err}</span> : note}
      </p>
    </section>
  );
}
