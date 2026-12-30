import Cta from '@/components/Cta';
import Packages from '@/components/Packages';
import { pageMeta } from '@/lib/site';
import './page.css';

export const metadata = pageMeta(
  'Services',
  'Photography and videography packages for events in Melbourne: Event Story, Event Essentials and custom quotes. How booking works.',
  { path: '/services' },
);

const STEPS = [
  ['01', 'Enquire', 'We prepare your personal quote.'],
  ['02', 'Book', 'A 50% deposit secures your date.'],
  ['03', 'Shoot', 'Shot list planned together beforehand.'],
  ['04', 'Deliver', 'Private online gallery.'],
];

export default function Services() {
  return (
    <>
      <main className="pg-services">
        <section className="page-hero wrap center" data-screen-label="01 Services Hero">
          <div className="counter rv">
            <b>01</b>
            <b>04</b>
          </div>
          <h1 className="h1 rv d1">Services</h1>
          <p className="lede rv d2">Photography and videography for events.</p>
        </section>

        <section className="wrap" id="packages" data-screen-label="02 Packages" style={{ paddingBottom: 'var(--sec)' }}>
          <div className="sec-head center rv">
            <div className="counter">
              <b>02</b>
              <b>04</b>
            </div>
            <h2 className="h1">Packages</h2>
          </div>
          <Packages />
          <p className="fine center">
            Prices in AUD. Travel outside Melbourne CBD &amp; Carlton and any applicable surcharges are confirmed in your
            written quote before booking.
          </p>
        </section>

        <section className="wrap" id="process" data-screen-label="03 How It Works" style={{ paddingBottom: 'var(--sec)' }}>
          <div className="sec-head rv" style={{ marginBottom: 60 }}>
            <div className="counter">
              <b>03</b>
              <b>04</b>
            </div>
            <h2 className="h1">How It Works</h2>
          </div>
          <div className="steps">
            {STEPS.map(([n, h, p]) => (
              <div className="step rv" key={n}>
                <div className="num">{n}</div>
                <h3 className="h3">{h}</h3>
                <p className="muted">{p}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="wrap" id="booking" data-screen-label="04 Booking" style={{ paddingBottom: 'var(--sec)' }}>
          <div className="sec-head rv" style={{ marginBottom: 60 }}>
            <div className="counter">
              <b>04</b>
              <b>04</b>
            </div>
            <h2 className="h1">Booking</h2>
          </div>
          <div className="rv">
            <table className="tbl">
              <tbody>
                <tr>
                  <td>Deposit</td>
                  <td>50% — due 14 days before</td>
                </tr>
                <tr>
                  <td>Balance</td>
                  <td>50% — due 7 days before</td>
                </tr>
                <tr>
                  <td>Cancellation</td>
                  <td>
                    Free — more than 14 days before
                    <br />
                    50% — 14 to 5 days before
                    <br />
                    70% — 4 to 3 days before
                    <br />
                    100% — 2 days before or on the day
                  </td>
                </tr>
                <tr>
                  <td>Postponement</td>
                  <td>1 free, within 180 days</td>
                </tr>
                <tr>
                  <td>RAW files</td>
                  <td>Not included</td>
                </tr>
              </tbody>
            </table>
            <p className="fine">Full terms are provided with your service agreement.</p>
          </div>
        </section>
      </main>
      <Cta />
    </>
  );
}
