import Cta from '@/components/Cta';
import { pageMeta } from '@/lib/site';
import NewsList, { type Notice } from './NewsList';
import './page.css';

export const metadata = pageMeta('News', 'Notices from nowaki visuals — closures, pricing and booking updates.', {
  path: '/news',
});

// Edit notices here, newest first. cat = closure | pricing | update. The weekday is worked out from the date.
// TODO(content): sample notices, replace with real ones.
const NOTICES: Notice[] = [
  {
    date: '2026-11-20',
    cat: 'closure',
    title: 'Holiday closure: 24 Dec – 5 Jan',
    body: 'Enquiries received during this period will be answered from 6 January.',
    isNew: true,
  },
  {
    date: '2026-11-01',
    cat: 'pricing',
    title: 'New packages: Event Essentials & Event Story',
    body: 'Two fixed-price packages for corporate events, with 15 preview photos by the next business day. Existing quotes remain valid for 3 months from issue.',
  },
  {
    date: '2026-10-15',
    cat: 'update',
    title: 'Now booking 2027 events',
    body: 'Enquiries for 2027 dates are now open.',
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
          <p className="fine" style={{ marginTop: 24 }}>
            Sample notices — replace with your own.
          </p>
        </section>
      </main>
      <Cta />
    </>
  );
}
