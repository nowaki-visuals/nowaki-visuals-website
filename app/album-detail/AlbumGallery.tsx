'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ALBUM_PHOTOS } from '@/lib/preview-photos';

// TODO(gallery): DEMO LOCK ONLY. The password is checked in the browser and can be bypassed.
// Never put real client photos behind it. The custom gallery will check access on the server
// (Postgres) and serve photos through short-lived presigned URLs.
const DEMO_PASSWORD = 'nowaki';
const KEY = 'nowaki_unlocked_seigo';

const RATIOS = ['4/5', '3/2', '4/5', '1/1', '3/4', '3/2', '4/5', '2/3', '3/2', '4/5', '1/1', '3/2'];
const CATS = ['Ceremony', 'Portraits', 'Reception'];
const PHOTOS = RATIOS.map((ratio, i) => ({
  ratio,
  cat: CATS[i % 3],
  tone: i % 3 === 1 ? 'mid' : '',
  label: `img_${String(i + 1).padStart(3, '0')}.jpg`,
  photo: ALBUM_PHOTOS[i],
}));

export default function AlbumGallery() {
  const [unlocked, setUnlocked] = useState(false);
  const [err, setErr] = useState('');
  const [pw, setPw] = useState('');
  const [favs, setFavs] = useState<Set<number>>(new Set());
  const [lb, setLb] = useState<number | null>(null); // open lightbox index
  const gate = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem(KEY)) setUnlocked(true);
    } catch {}
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.trim().toLowerCase() === DEMO_PASSWORD) {
      try {
        localStorage.setItem(KEY, '1');
      } catch {}
      setUnlocked(true);
    } else {
      setErr('That password doesn’t match. Try again.');
      // Restart the shake animation. Done on the element directly so React never
      // overwrites the `in` class the scroll reveal added.
      const g = gate.current!;
      g.classList.remove('shake');
      void g.offsetWidth;
      g.classList.add('shake');
    }
  };

  const lock = () => {
    try {
      localStorage.removeItem(KEY);
    } catch {}
    setUnlocked(false);
  };

  const toggleFav = (i: number) =>
    setFavs((f) => {
      const n = new Set(f);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  // Lightbox
  const close = useCallback(() => setLb(null), []);
  const move = useCallback((d: number) => setLb((i) => (i === null ? i : (i + d + PHOTOS.length) % PHOTOS.length)), []);
  useEffect(() => {
    if (lb === null) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') move(-1);
      if (e.key === 'ArrowRight') move(1);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [lb, close, move]);

  return (
    <div className={unlocked ? 'unlocked' : ''}>
      <section className="section wrap gate-sec" data-screen-label="02 Password Gate">
        <div className="gate rv" ref={gate}>
          <div>
            <div className="counter">
              <b>
                <i className="bx bxs-lock-alt"></i>
              </b>
              <b>Private</b>
            </div>
            <h2 className="h2" style={{ marginBottom: 20 }}>
              This album is private.
            </h2>
            <p className="muted">Enter the password from your email.</p>
          </div>
          <form onSubmit={submit}>
            <div className="row">
              <input
                className="input"
                type="password"
                placeholder="Password"
                aria-label="Password"
                autoComplete="off"
                value={pw}
                onChange={(e) => setPw(e.target.value)}
              />
              <button className="btn light" type="submit">
                Unlock
              </button>
            </div>
            <div className="err">{err}</div>
            <div className="hint">
              Demo password: <b style={{ color: 'var(--muted)' }}>{DEMO_PASSWORD}</b> · Lost it?{' '}
              <Link href="/contact" style={{ textDecoration: 'underline' }}>
                Contact us
              </Link>
            </div>
          </form>
        </div>
      </section>

      <section className="section wrap gallery-wrap" data-screen-label="03 Gallery">
        <div className="g-bar">
          <div></div>
          <div className="btn-row">
            <button className="btn ghost sm" onClick={lock}>
              <i className="bx bxs-lock-alt"></i>Lock
            </button>
            {/* TODO(gallery): Download All is not wired up yet. */}
            <button className="btn light sm">
              <i className="bx bx-download"></i>Download All
            </button>
          </div>
        </div>
        <div className="masonry">
          {PHOTOS.map((p, i) => (
            <div className="lb-item" data-cat={p.cat} key={p.label} style={{ cursor: 'zoom-in' }} onClick={() => setLb(i)}>
              <button
                className={`fav${favs.has(i) ? ' on' : ''}`}
                aria-label="Favourite"
                aria-pressed={favs.has(i)}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFav(i);
                }}
              >
                <i className={`bx ${favs.has(i) ? 'bxs-heart' : 'bx-heart'}`}></i>
              </button>
              <div className={`ph ${p.tone}`} style={{ aspectRatio: p.ratio }} data-label={p.label}>
                <img src={p.photo.src} alt={p.photo.alt} loading="lazy" decoding="async" />
              </div>
            </div>
          ))}
        </div>
      </section>

      <div
        className={`lb${lb !== null ? ' open' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <button className="close" aria-label="Close" onClick={close}>
          <i className="bx bx-x"></i>
        </button>
        <button className="circle-btn prev" aria-label="Previous" onClick={() => move(-1)}>
          <i className="bx bx-chevron-left"></i>
        </button>
        <div className="lb-stage">
          <div className="ph" data-label={lb !== null ? PHOTOS[lb].label : ''}>
            {lb !== null && <img src={PHOTOS[lb].photo.src} alt={PHOTOS[lb].photo.alt} decoding="async" />}
          </div>
        </div>
        <button className="circle-btn next" aria-label="Next" onClick={() => move(1)}>
          <i className="bx bx-chevron-right"></i>
        </button>
        <div className="lb-count">
          {lb !== null && `${String(lb + 1).padStart(2, '0')}  /  ${String(PHOTOS.length).padStart(2, '0')}`}
        </div>
      </div>
    </div>
  );
}
