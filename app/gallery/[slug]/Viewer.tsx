'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { GalleryPhoto } from '@/lib/gallery/view';
import { freshDownload, type FreshLinks } from './fresh';

type Props = {
  list: GalleryPhoto[];
  start: number;
  favs: Set<string>;
  /** Absent for guests (no favourites). */
  onFav?: (id: string) => void;
  onClose: () => void;
  /** Keeps signed links fresh (./fresh.ts). */
  fresh: FreshLinks;
  /** The gallery's downloads API, for a fresh download link once the page's links are old. */
  downloadsUrl: string;
};

const pad = (n: number) => String(n).padStart(2, '0');
const CLOSE_MS = 350;

/**
 * Full-screen photo viewer, in the site's light lightbox style.
 * Arrow keys / swipe to move, F to favourite, Esc to close. Neighbouring photos are preloaded.
 */
export default function Viewer({ list, start, favs, onFav, onClose, fresh, downloadsUrl }: Props) {
  const [index, setIndex] = useState(start);
  const [dir, setDir] = useState<1 | -1>(1);
  const [shown, setShown] = useState(false); // drives the open/close fade
  const [menu, setMenu] = useState(false);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  // A favourite removed while viewing the Favourites list shrinks the list: keep index in range.
  const n = list.length;
  const i = Math.min(index, n - 1);
  const p = list[i];

  const close = useCallback(() => {
    setShown(false);
    window.setTimeout(onClose, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : CLOSE_MS);
  }, [onClose]);

  const move = useCallback(
    (d: 1 | -1) => {
      if (n < 2) return;
      setDir(d);
      setMenu(false);
      setIndex((x) => (Math.min(x, n - 1) + d + n) % n);
    },
    [n],
  );

  // Open: fade in, lock page scroll, move focus in; on unmount restore both.
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const html = document.documentElement;
    const scrollbar = window.innerWidth - html.clientWidth;
    html.style.overflow = 'hidden';
    html.style.paddingRight = scrollbar ? `${scrollbar}px` : '';
    const raf = requestAnimationFrame(() => setShown(true));
    closeBtn.current?.focus({ preventScroll: true });
    return () => {
      cancelAnimationFrame(raf);
      html.style.overflow = '';
      html.style.paddingRight = '';
      prev?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (n === 0) onClose();
  }, [n, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (menu) setMenu(false);
        else close();
      } else if (e.key === 'ArrowRight') move(1);
      else if (e.key === 'ArrowLeft') move(-1);
      else if ((e.key === 'f' || e.key === 'F') && !e.metaKey && !e.ctrlKey && p && onFav) onFav(p.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close, move, menu, onFav, p]);

  // Preload the next and previous photos so moving feels instant.
  useEffect(() => {
    if (n < 2) return;
    for (const d of [1, -1]) {
      const img = new Image();
      img.src = list[(i + d + n) % n].lg.url;
    }
  }, [i, n, list]);

  if (!p) return null;
  const fav = favs.has(p.id);

  return (
    <div
      className={`gv${shown ? ' shown' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Photo ${i + 1} of ${n}`}
      onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        const t = touch.current;
        touch.current = null;
        if (!t) return;
        const dx = e.changedTouches[0].clientX - t.x;
        const dy = e.changedTouches[0].clientY - t.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1);
        else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) close();
      }}
    >
      <div className="gv-top">
        <div className="gv-count" aria-live="polite">
          <b>{pad(i + 1)}</b>
          <span></span>
          <b>{pad(n)}</b>
        </div>
        <div className="gv-tools">
          {onFav && (
            <button className={`gv-tool${fav ? ' on' : ''}`} onClick={() => onFav(p.id)} aria-pressed={fav} title="Favourite (F)">
              <i className={`bx ${fav ? 'bxs-heart' : 'bx-heart'}`}></i>
              <span>{fav ? 'Saved' : 'Favourite'}</span>
            </button>
          )}
          {p.download.web && (
            <div className="gv-dl">
              <button className="gv-tool" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-haspopup="menu">
                <i className="bx bx-download"></i>
                <span>Download</span>
              </button>
              {menu && (
                <div className="gv-menu" role="menu" onClick={() => setMenu(false)}>
                  <a role="menuitem" href={p.download.web} onClick={freshDownload(fresh, downloadsUrl, p.id, 'web')}>
                    <b>Web size</b>
                    <span>JPEG · up to 2400 px · for sharing</span>
                  </a>
                  {p.download.original && (
                    <a role="menuitem" href={p.download.original} onClick={freshDownload(fresh, downloadsUrl, p.id, 'original')}>
                      <b>Full resolution</b>
                      <span>
                        Original · {p.w} × {p.h} · {p.download.originalMb} MB
                      </span>
                    </a>
                  )}
                </div>
              )}
            </div>
          )}
          <button className="gv-close" ref={closeBtn} onClick={close} aria-label="Close">
            <i className="bx bx-x"></i>
          </button>
        </div>
      </div>

      <div className="gv-stage" onClick={(e) => e.target === e.currentTarget && close()}>
        {/* key change remounts the frame, which replays the slide-in in the direction of travel */}
        <figure className={`gv-frame ${dir > 0 ? 'fwd' : 'back'}`} key={p.id} style={{ '--ar': p.w / p.h, aspectRatio: `${p.w} / ${p.h}` } as React.CSSProperties}>
          <span className="gl-blur" style={{ backgroundImage: `url(${p.blur})` }}></span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="gl-img"
            src={p.lg.url}
            alt={`Photo ${i + 1} of ${n}`}
            width={p.lg.w}
            height={p.lg.h}
            ref={(el) => {
              if (el && el.complete && el.naturalWidth) el.classList.add('ld');
            }}
            onLoad={(e) => e.currentTarget.classList.add('ld')}
            onError={fresh.onImgError}
          />
        </figure>
      </div>

      {n > 1 && (
        <>
          <button className="circle-btn gv-prev" onClick={() => move(-1)} aria-label="Previous photo">
            <i className="bx bx-chevron-left"></i>
          </button>
          <button className="circle-btn gv-next" onClick={() => move(1)} aria-label="Next photo">
            <i className="bx bx-chevron-right"></i>
          </button>
        </>
      )}
      <div className="gv-hint">
        <span>
          <kbd>←</kbd>
          <kbd>→</kbd> browse
        </span>
        {onFav && (
          <span>
            <kbd>F</kbd> favourite
          </span>
        )}
        <span>
          <kbd>Esc</kbd> close
        </span>
      </div>
    </div>
  );
}
