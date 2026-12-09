'use client';

import { useRef, useState } from 'react';

// TODO(content): replace with real client testimonials.
const T = [
  { q: '“Client testimonial to be supplied.”', n: 'Client name', r: 'Event type' },
  { q: '“Client testimonial to be supplied.”', n: 'Client name', r: 'Event type' },
];

/** Home page testimonial card: fades the quote out, swaps it, fades back in. */
export default function Testimonials() {
  const [i, setI] = useState(0);
  const [visible, setVisible] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = (d: number) => {
    setVisible(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setI((cur) => (cur + d + T.length) % T.length);
      setVisible(true);
    }, 250);
  };
  const t = T[i];

  return (
    <div className="testi-card rv">
      <div className="testi-inner">
        <p className="testi-quote" style={{ color: 'var(--dim)', opacity: visible ? 1 : 0 }}>
          {t.q}
        </p>
        <div className="testi-foot">
          <div>
            <div className="h3">{t.n}</div>
            <div className="role">{t.r}</div>
          </div>
          <div className="testi-nav">
            <button className="circle-btn" aria-label="Previous" onClick={() => show(-1)}>
              <i className="bx bx-chevron-left"></i>
            </button>
            <button className="circle-btn" aria-label="Next" onClick={() => show(1)}>
              <i className="bx bx-chevron-right"></i>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
