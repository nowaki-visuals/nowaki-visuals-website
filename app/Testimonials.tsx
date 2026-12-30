'use client';

import { useRef, useState } from 'react';
import { GOOGLE_LEAVE_REVIEW_URL, GOOGLE_REVIEWS_URL, REVIEWS } from '@/lib/reviews';

function GoogleLinks() {
  if (!GOOGLE_REVIEWS_URL && !GOOGLE_LEAVE_REVIEW_URL) return null;
  return (
    <div className="testi-links">
      {GOOGLE_REVIEWS_URL && (
        <a className="btn sm light" href={GOOGLE_REVIEWS_URL} target="_blank" rel="noopener noreferrer">
          <i className="bx bxl-google" aria-hidden="true"></i>Read all our reviews on Google
        </a>
      )}
      {GOOGLE_LEAVE_REVIEW_URL && (
        <a className="btn sm ghost" href={GOOGLE_LEAVE_REVIEW_URL} target="_blank" rel="noopener noreferrer">
          Leave us a review
        </a>
      )}
    </div>
  );
}

/** Shown until there are real reviews: facts from the packages, not quotes. */
function Promise() {
  return (
    <div className="testi-card rv">
      <div className="testi-inner">
        <ul className="testi-promise">
          <li>15 edited preview photos by the next business day.</li>
          <li>Your full gallery in 4 business days.</li>
          <li>Fixed-price packages, agreed up front.</li>
        </ul>
        <div className="testi-foot">
          <div>
            <div className="h3">Every booking</div>
            <div className="role">Private online gallery · 90-day download access</div>
          </div>
        </div>
        <GoogleLinks />
      </div>
    </div>
  );
}

/** Home page review card: fades the quote out, swaps it, fades back in. */
export default function Testimonials() {
  const [i, setI] = useState(0);
  const [visible, setVisible] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  if (REVIEWS.length === 0) return <Promise />;

  const show = (d: number) => {
    setVisible(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setI((cur) => (cur + d + REVIEWS.length) % REVIEWS.length);
      setVisible(true);
    }, 250);
  };
  const r = REVIEWS[i % REVIEWS.length];

  return (
    <div className="testi-card rv">
      <div className="testi-inner">
        <p className="testi-quote" style={{ opacity: visible ? 1 : 0 }}>
          “{r.text}”
        </p>
        <div className="testi-foot">
          <div style={{ opacity: visible ? 1 : 0, transition: 'opacity .35s' }}>
            <div className="h3">{r.name}</div>
            <div className="role">
              <span className="testi-stars" aria-label={`${r.stars} out of 5 stars`}>
                {'★'.repeat(r.stars)}
              </span>{' '}
              {r.event} · {r.month}
            </div>
          </div>
          {REVIEWS.length > 1 && (
            <div className="testi-nav">
              <button className="circle-btn" aria-label="Previous review" onClick={() => show(-1)}>
                <i className="bx bx-chevron-left"></i>
              </button>
              <button className="circle-btn" aria-label="Next review" onClick={() => show(1)}>
                <i className="bx bx-chevron-right"></i>
              </button>
            </div>
          )}
        </div>
        <GoogleLinks />
      </div>
    </div>
  );
}
