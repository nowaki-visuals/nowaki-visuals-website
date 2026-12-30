import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BOOKING_ENABLED, CAL_LINK } from '@/lib/booking';
import { pageMeta } from '@/lib/site';
import BookingEmbed from './BookingEmbed';
import './page.css';

export const metadata = pageMeta('Book a time', 'Pick a day and time that suits you to talk with nowaki visuals about your event.', {
  path: '/book',
});

// No CTA band on this page: the calendar is the call to action.
// Switched off (404) until CAL_LINK is set in lib/booking.ts.
export default function Book() {
  if (!BOOKING_ENABLED) notFound();

  return (
    <main className="pg-book">
      <section className="page-hero wrap" data-screen-label="01 Book Hero">
        <div className="counter rv">
          <b>01</b>
          <b>01</b>
        </div>
        <h1 className="h1 rv d1">Book a time.</h1>
        <p className="lede rv d2">Pick a day and time that suits you. You’ll get a confirmation by email.</p>
      </section>

      <section className="wrap" data-screen-label="02 Calendar" style={{ paddingBottom: 'var(--sec)' }}>
        <BookingEmbed calLink={CAL_LINK} />
        <p className="alt">
          Not sure which package fits? <Link href="/contact?src=book">Send us an enquiry instead.</Link>
        </p>
      </section>
    </main>
  );
}
