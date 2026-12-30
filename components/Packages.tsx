import Link from 'next/link';
import BookButton from '@/components/BookButton';
import { calLinkFor, PACKAGE_EVENTS } from '@/lib/booking';
import { PACKAGES } from '@/lib/packages';

/**
 * Package cards (Home + Services). Each card has "Book here", which opens that package's Cal.com
 * calendar in a pop-up (Custom: a free 15-minute call), and "Enquire now", which links to the
 * contact form with ?package=<id>. With booking off (lib/booking.ts), only "Enquire now".
 */
export default function Packages() {
  return (
    <div className="pkgs">
      {PACKAGES.map((p, i) => (
        <article key={p.id} className={`pkg rv d${i}${p.popular ? ' pop' : ''}`} id={`pkg-${p.id}`}>
          {p.popular && (
            <span className="pkg-badge">
              <i className="bx bxs-star"></i>Most popular
            </span>
          )}
          <h3 className="pkg-name">{p.name}</h3>
          <div className="pkg-sub">{p.sub}</div>
          {p.price ? (
            <div className="pkg-price">
              <span className="cur">AUD$</span>
              <b>{p.price}</b>
            </div>
          ) : (
            <div className="pkg-price">
              <b style={{ fontSize: 'clamp(30px,2.4vw,44px)' }}>On enquiry</b>
            </div>
          )}
          <div className="pkg-was"></div>
          <ul className="pkg-list">
            {p.items.map((t) => (
              <li key={t}>
                <i className="bx bx-check"></i>
                <span>{t}</span>
              </li>
            ))}
          </ul>
          {p.note && <p className="pkg-note">{p.note}</p>}
          {(() => {
            const btn = `btn${p.popular ? '' : ' light'}`;
            const calLink = calLinkFor(PACKAGE_EVENTS[p.id]);
            const enquire = (cls: string) => (
              <Link className={cls} href={`/contact?package=${p.id}`} data-package={p.id}>
                Enquire now
              </Link>
            );
            if (!calLink) return enquire(btn);
            return (
              <div className="pkg-btns">
                <BookButton className={btn} calLink={calLink} source={p.id}>
                  Book here
                </BookButton>
                {enquire('btn ghost')}
              </div>
            );
          })()}
        </article>
      ))}
    </div>
  );
}
