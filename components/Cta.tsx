import Link from 'next/link';

/** "You can trust us…" band shown above the footer on every page except Contact. */
export default function Cta() {
  return (
    <section className="cta">
      <div className="ph mid"></div>
      <div className="cta-in rv">
        <h2>You can trust us with capturing some of your best memories!</h2>
        <p className="lede" style={{ color: 'var(--fg)', maxWidth: 720 }}>
          Tell us about your event — we’ll prepare a personal quote after hearing what you need.
        </p>
        <Link className="btn" href="/contact?src=cta">
          Contact Us
        </Link>
      </div>
    </section>
  );
}
