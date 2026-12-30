import Cta from '@/components/Cta';
import { pageMeta } from '@/lib/site';
import NewsList, { type Notice } from './NewsList';
import './page.css';

export const metadata = pageMeta('News', 'Notices from nowaki visuals — closures, pricing and booking updates.', {
  path: '/news',
});

// Edit notices here, newest first. cat = closure | pricing | update. The weekday is worked out from the date.
const NOTICES: Notice[] = [
  {
    date: '2026-12-08',
    cat: 'update',
    title: 'Our new website is live',
    body: 'Browse our packages and recent work, and send an enquiry straight from the Contact page.',
    isNew: true,
  },
];

export default function News() {
  return (
    <>
      <main className="pg-news">
        <section className="page-hero wrap" data-screen-label="01 News Hero">
          <div className="counter rv">
            <b>01</b>
            <b>01</b>
          </div>
          <h1 className="h1 rv d1">News</h1>
        </section>

        <section className="wrap" data-screen-label="02 Notices" style={{ paddingBottom: 'var(--sec)' }}>
          <NewsList notices={NOTICES} />
        </section>
      </main>
      <Cta />
    </>
  );
}
