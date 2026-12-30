import Cta from '@/components/Cta';
import { pageMeta } from '@/lib/site';
import QaNav from './QaNav';
import './page.css';

export const metadata = pageMeta('Q&A', 'Questions about booking, delivery, files and usage with nowaki visuals.', {
  path: '/qa',
});

const GROUPS: { id: string; title: string; items: [q: string, a: string][] }[] = [
  {
    id: 'booking',
    title: 'Booking',
    items: [
      ['How do I book?', 'Send us an enquiry. We’ll prepare a personal quote, and a 50% deposit secures your date.'],
      ['When are payments due?', 'Deposit 50% — 14 days before the event. Balance 50% — 7 days before.'],
      [
        'Can I cancel or postpone?',
        'Cancellation is free more than 14 days before the event. After that, a share of the total fee applies: 50% from 14 to 5 days before, 70% from 4 to 3 days before, and 100% from 2 days before or on the day. One free postponement within 180 days is available with more than 14 days’ notice.',
      ],
      ['Do you travel?', 'Yes. Travel within Melbourne CBD and Carlton is free; further afield is included in your quote.'],
      [
        'What’s included in the price?',
        'Your written quote shows the total payable, including GST if applicable and any known travel or surcharges — nothing is added after you accept.',
      ],
    ],
  },
  {
    id: 'delivery',
    title: 'Delivery',
    items: [
      [
        'How long does delivery take?',
        '15 edited preview photos by the next business day. Full photo gallery in 4 business days. Short-form video first cut in 6 business days, final version 3 business days after your feedback.',
      ],
      [
        'Can I get it faster?',
        'Yes — Rush delivery brings the full gallery to 2 business days and the video first cut to 4. Quoted on enquiry.',
      ],
      ['How do I access my photos?', 'Via your own private online gallery: sign in with a one-time code we email you (no password), and download for 90 days.'],
    ],
  },
  {
    id: 'files',
    title: 'Files & Usage',
    items: [
      ['Can I get the RAW files?', 'RAW files are not included. High-resolution formats are available on enquiry.'],
      [
        'Can I post the photos online?',
        'Yes — your own website, organic social media and internal communications are included. Please tag @nowaki_visuals where possible.',
      ],
      [
        'Can I use them for advertising?',
        'Paid advertising, commercial print and packaging require a commercial licence — available on enquiry.',
      ],
    ],
  },
];

export default function Qa() {
  return (
    <>
      <main className="pg-qa">
        <section className="page-hero wrap" data-screen-label="01 Q&A Hero">
          <div className="counter rv">
            <b>01</b>
            <b>01</b>
          </div>
          <h1 className="h1 rv d1">Q&amp;A</h1>
        </section>

        <section className="wrap" data-screen-label="02 Questions" style={{ paddingBottom: 'var(--sec)' }}>
          <div className="qa-grid">
            <QaNav groups={GROUPS.map(({ id, title }) => ({ id, title }))} />
            <div className="rv d1">
              {GROUPS.map((g, gi) => (
                <div className="qa-group" id={g.id} key={g.id}>
                  <h2 className="h3">{g.title}</h2>
                  {g.items.map(([q, a], qi) => (
                    <details key={q} open={gi === 0 && qi === 0}>
                      <summary>
                        <span className="q">Q.</span>
                        {q}
                        <i className="bx bx-plus"></i>
                      </summary>
                      <p>{a}</p>
                    </details>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Cta />
    </>
  );
}
