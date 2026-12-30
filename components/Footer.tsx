import Link from 'next/link';
import { Fragment } from 'react';
import { SITE } from '@/lib/site';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="foot-top">
          <div>
            <Link className="logo-foot" href="/" aria-label="nowaki visuals — home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/logo-lockup.png" alt="nowaki visuals" />
            </Link>
            <div className="socials">
              <a href={SITE.instagram} target="_blank" rel="noopener" aria-label="Instagram">
                <i className="bx bxl-instagram-alt"></i>
              </a>
              <a href={SITE.linkedin} target="_blank" rel="noopener" aria-label="LinkedIn">
                <i className="bx bxl-linkedin"></i>
              </a>
            </div>
          </div>
          <div className="foot-col">
            <h4>About</h4>
            <Link href="/services">Service</Link>
            <Link href="/album">Album</Link>
            <Link href="/qa">Q&amp;A</Link>
            <Link href="/news">News</Link>
            <Link href="/sign-in">Client login</Link>
          </div>
          <div className="foot-col">
            <h4>Contact</h4>
            <a href={SITE.phoneHref}>{SITE.phone}</a>
            <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
            <a href={SITE.instagram} target="_blank" rel="noopener">
              {SITE.instagramHandle}
            </a>
          </div>
        </div>
        <div className="foot-bottom">
          © 2026 nowaki visuals. All rights reserved.
          {/* Each part keeps its words together, so a narrow screen breaks only at the "·" (never mid-ABN). */}
          <div style={{ marginTop: 12, fontSize: 13, fontWeight: 400, color: 'var(--dim)' }}>
            {SITE.legal.split(' · ').map((part, i) => (
              <Fragment key={part}>
                {i > 0 && ' · '}
                <span style={{ whiteSpace: 'nowrap' }}>{part}</span>
              </Fragment>
            ))}
          </div>
          <div style={{ marginTop: 4, fontSize: 13, fontWeight: 400, color: 'var(--dim)' }}>
            <Link className="foot-privacy" href="/privacy">
              Privacy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
