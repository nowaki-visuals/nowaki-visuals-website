import Link from 'next/link';
import './not-found.css';

// 404 page for unknown URLs. It renders inside the root layout, so the nav and footer stay.
// Next.js adds <meta name="robots" content="noindex"> and the 404 status itself.
export default function NotFound() {
  return (
    <main className="pg-404">
      <section className="page-hero wrap" data-screen-label="01 Not found">
        <div className="counter rv">
          <b>404</b>
        </div>
        <h1 className="h1 rv d1">This page is out of frame.</h1>
        <p className="lede rv d2">The link may be old or mistyped. Try one of these instead.</p>
        <div className="btn-row rv d3">
          <Link className="btn" href="/">
            Home
          </Link>
          <Link className="btn light" href="/album">
            Album
          </Link>
          <Link className="btn light" href="/contact?src=404">
            Contact
          </Link>
        </div>
      </section>
    </main>
  );
}
