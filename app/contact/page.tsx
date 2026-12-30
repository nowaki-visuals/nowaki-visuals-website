import Link from 'next/link';
import { BOOKING_ENABLED } from '@/lib/booking';
import { pageMeta, SITE } from '@/lib/site';
import ContactForm from './ContactForm';
import './page.css';

export const metadata = pageMeta('Enquire', 'Tell us about your event and nowaki visuals will prepare a personal quote.', {
  path: '/contact',
});

const INFO = [
  { lbl: 'Email', val: SITE.email, href: `mailto:${SITE.email}`, icon: 'bx-envelope' },
  { lbl: 'Phone', val: SITE.phone, href: SITE.phoneHref, icon: 'bx-phone' },
  { lbl: 'Instagram', val: SITE.instagramHandle, href: SITE.instagram, icon: 'bxl-instagram-alt', external: true },
  { lbl: 'LinkedIn', val: 'nowaki visuals', href: SITE.linkedin, icon: 'bxl-linkedin', external: true },
];

// No CTA band on this page: the form is the call to action.
export default function Contact() {
  return (
    <main className="pg-contact">
      <section className="page-hero wrap" data-screen-label="01 Enquire Hero">
        <div className="counter rv">
          <b>01</b>
          <b>01</b>
        </div>
        <h1 className="h1 rv d1">Tell us about your event.</h1>
        {BOOKING_ENABLED && (
          <p className="book-alt rv d2">
            Prefer to pick a time?{' '}
            <Link href="/book">
              Book online <i className="bx bx-right-arrow-alt" aria-hidden="true"></i>
            </Link>
          </p>
        )}
      </section>

      <section className="wrap" data-screen-label="02 Form" style={{ paddingBottom: 'var(--sec)' }}>
        <div className="c-grid">
          <div className="rv">
            <div className="info">
              {INFO.map((x, i) => (
                <a
                  key={x.lbl}
                  href={x.href}
                  {...(x.external ? { target: '_blank', rel: 'noopener' } : {})}
                  style={i === INFO.length - 1 ? { borderBottom: '1px solid var(--line)' } : undefined}
                >
                  <div>
                    <div className="lbl">{x.lbl}</div>
                    <div className="val">{x.val}</div>
                  </div>
                  <i className={`bx ${x.icon}`}></i>
                </a>
              ))}
            </div>
          </div>
          <ContactForm />
        </div>
      </section>
    </main>
  );
}
