'use client';

import { useEffect, useRef, useState } from 'react';

/** Horizontal scroll-snap slider with prev/next buttons (home page services). */
export default function Slider({ className, children }: { className?: string; children: React.ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  useEffect(() => {
    const t = track.current!;
    const sync = () => {
      setAtStart(t.scrollLeft < 4);
      setAtEnd(t.scrollLeft + t.clientWidth > t.scrollWidth - 4);
    };
    t.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    sync();
    return () => {
      t.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, []);

  const step = () => (track.current?.firstElementChild?.getBoundingClientRect().width || 300) + 30;
  const go = (dir: 1 | -1) => track.current?.scrollBy({ left: dir * step(), behavior: 'smooth' });

  return (
    <div className={className}>
      <div className="track" ref={track}>
        {children}
      </div>
      <div className="arrows">
        <button className="circle-btn" aria-label="Previous" disabled={atStart} onClick={() => go(-1)}>
          <i className="bx bx-chevron-left"></i>
        </button>
        <button className="circle-btn" aria-label="Next" disabled={atEnd} onClick={() => go(1)}>
          <i className="bx bx-chevron-right"></i>
        </button>
      </div>
    </div>
  );
}
