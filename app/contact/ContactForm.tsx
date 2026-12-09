'use client';

import Link from 'next/link';
import { Fragment, useEffect, useRef, useState } from 'react';
import { pageName, previousPath, track } from '@/lib/analytics';
import { PACKAGES, type PackageId } from '@/lib/packages';
import { SITE } from '@/lib/site';

const SERVICES = [
  ['photography', 'Photography'],
  ['videography', 'Videography'],
  ['second-shooter', 'Second shooter'],
  ['rush', 'Rush delivery'],
  ['vertical', 'Vertical 9:16 video'],
] as const;

const PILL_NAMES: Record<string, string> = { 'event-story': 'Event Story', 'event-essentials': 'Event Essentials', custom: 'Custom quote' };

/** Where the visitor came from: ?src=…, else the previous page on this site, else the referring site. */
function sourcePage(src: string | null): string {
  if (src) return src;
  const prev = previousPath('/contact');
  if (prev) return pageName(prev);
  if (document.referrer) {
    try {
      const u = new URL(document.referrer);
      return u.origin === window.location.origin ? pageName(u.pathname) : u.hostname;
    } catch {}
  }
  return 'direct';
}

/** Enquiry form. Posts JSON to /api/enquiry, which emails it through Resend. */
export default function ContactForm() {
  const [pkg, setPkg] = useState<PackageId>('custom');
  const [fromPkg, setFromPkg] = useState<string | null>(null); // ?package=… from a package button
  const [srcPage, setSrcPage] = useState('direct');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const loadedAt = useRef(0);

  useEffect(() => {
    loadedAt.current = Date.now();
    const qs = new URLSearchParams(window.location.search);
    const p = qs.get('package');
    setSrcPage(sourcePage(qs.get('src')));
    if (p) {
      setFromPkg(p);
      setPkg(PACKAGES.some((x) => x.id === p) ? (p as PackageId) : 'custom');
    }
  }, []);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data = {
      package: pkg,
      services: fd.getAll('svc'),
      name: fd.get('name'),
      email: fd.get('email'),
      date: fd.get('date'),
      message: fd.get('message'),
      source_package: fromPkg || '',
      source_page: srcPage,
      hp_nv: fd.get('hp_nv'),
      elapsed: Date.now() - loadedAt.current,
    };
    setErr('');
    setSending(true);
    try {
      const r = await fetch('/api/enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(out.error || 'Sorry — your enquiry could not be sent.');
      track({
        event: 'enquiry_submit',
        package: data.package,
        source_package: data.source_package || 'none',
        source_page: data.source_page,
      });
      setDone(true);
    } catch (e2) {
      setErr(e2 instanceof TypeError ? 'Sorry — we couldn’t reach the server.' : (e2 as Error).message);
      setSending(false);
    }
  };

  return (
    // `done` sits on an inner div: React rewriting the outer className would drop the
    // `in` class added by the scroll reveal and hide the whole block.
    <div className="rv d1" id="formWrap">
      <div className={done ? 'done' : undefined}>
      <form className="card" onSubmit={submit}>
        <div className="field full">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <label style={{ fontSize: 14, fontWeight: 600, color: 'var(--muted)' }}>Package</label>
            <span className="src-pill" hidden={!fromPkg}>
              <i className="bx bx-link-alt"></i>
              <span>{fromPkg && `From: ${PILL_NAMES[fromPkg] || fromPkg} package`}</span>
            </span>
          </div>
          <div className="seg">
            <input type="radio" name="package" id="p1" value="event-story" checked={pkg === 'event-story'} onChange={() => setPkg('event-story')} />
            <label htmlFor="p1">
              Event Story · $1,490 <span className="pop">Most popular</span>
            </label>
            <input type="radio" name="package" id="p2" value="event-essentials" checked={pkg === 'event-essentials'} onChange={() => setPkg('event-essentials')} />
            <label htmlFor="p2">Event Essentials · $590</label>
            <input type="radio" name="package" id="p4" value="custom" checked={pkg === 'custom'} onChange={() => setPkg('custom')} />
            <label htmlFor="p4">Custom / not sure</label>
          </div>
        </div>
        {/* Kept in the DOM (not unmounted) when hidden, so ticked services survive switching packages. */}
        <div className="field full" style={{ display: pkg === 'custom' ? undefined : 'none' }}>
          <label>Services needed</label>
          <div className="checks">
            {SERVICES.map(([v, label], i) => (
              <Fragment key={v}>
                <input type="checkbox" id={`c${i + 1}`} name="svc" value={v} defaultChecked={v === 'photography'} />
                <label htmlFor={`c${i + 1}`}>{label}</label>
              </Fragment>
            ))}
          </div>
        </div>
        <div className="field">
          <label htmlFor="n">Name</label>
          <input className="input" id="n" name="name" required placeholder="Your name" />
        </div>
        <div className="field">
          <label htmlFor="e">Email</label>
          <input className="input" id="e" name="email" type="email" required placeholder="you@email.com" />
        </div>
        <div className="field full">
          <label htmlFor="d">Event date</label>
          <input className="input" id="d" name="date" type="date" />
        </div>
        <div className="field full">
          <label htmlFor="m">Tell us about it</label>
          <textarea className="input" id="m" name="message" placeholder="Event type, venue, hours…"></textarea>
        </div>
        {/* Spam trap: hidden from people, bots fill it in. Named so browsers and password managers won't autofill it. */}
        <div className="hp" aria-hidden="true">
          <label htmlFor="hp_nv">Leave this field empty</label>
          <input id="hp_nv" name="hp_nv" type="text" tabIndex={-1} autoComplete="off" data-lpignore="true" data-1p-ignore="" data-form-type="other" />
        </div>
        <div className="full" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          <span></span>
          <button className="btn light" type="submit" disabled={sending}>
            {sending ? (
              'Sending…'
            ) : (
              <>
                Send Enquiry <i className="bx bx-right-arrow-alt" style={{ fontSize: 20 }}></i>
              </>
            )}
          </button>
        </div>
        <p className="form-err" role="alert">
          {err ? (
            <>
              {err} Please email <a href={`mailto:${SITE.email}`}>{SITE.email}</a> or call <a href={SITE.phoneHref}>{SITE.phone}</a>.
            </>
          ) : null}
        </p>
      </form>
      <div className="sent card">
        <div className="circle-btn">
          <i className="bx bx-check"></i>
        </div>
        <h2 className="h2" style={{ marginBottom: 16 }}>
          Thanks — we got it.
        </h2>
        <p className="muted" style={{ marginBottom: 40 }}>
          We’ll be in touch with your personal quote.
        </p>
        <Link className="btn" href="/album">
          Browse Albums
        </Link>
      </div>
      </div>
    </div>
  );
}
