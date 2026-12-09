import Link from 'next/link';
import { PACKAGES } from '@/lib/packages';

/** Package cards (Home + Services). Each button links to the contact form with ?package=<id>. */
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
          <Link className={`btn${p.popular ? '' : ' light'}`} href={`/contact?package=${p.id}`} data-package={p.id}>
            {p.price ? `Enquire about ${p.name}` : 'Request a quote'}
          </Link>
        </article>
      ))}
    </div>
  );
}
