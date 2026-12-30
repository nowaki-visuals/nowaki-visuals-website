// DRAFT: wording to be approved by Seigo before this merges.
// Written for the site as it will be once the client gallery and bookings launch.
// LAST_UPDATED (2026-12-30) is a placeholder: change it to the launch date.
import { pageMeta, SITE } from '@/lib/site';
import './page.css';

export const metadata = pageMeta(
  'Privacy',
  'How nowaki visuals collects, uses and stores personal information from enquiries, client galleries, bookings and invoices.',
  { path: '/privacy' },
);

const LAST_UPDATED = { iso: '2026-12-30', label: '30 December 2026' };

const PROVIDERS: [service: string, use: string, where: string][] = [
  ['Vercel', 'Runs this website', 'Sydney, Australia (Vercel may also process data in the United States)'],
  ['Resend', 'Sends enquiry emails to our Google Workspace inbox (Resend keeps them for 30 days)', 'United States'],
  ['Clerk', 'Client gallery sign-in', 'United States'],
  ['Neon', 'Database for albums, favourites and who can open each album', 'Sydney, Australia'],
  ['Wasabi', 'Stores your photos', 'Sydney, Australia'],
  ['Cal.com', 'Bookings', 'United States'],
  ['Xero and Stripe', 'Invoices and payments', 'Australia, New Zealand and the United States'],
];

export default function Privacy() {
  const mail = <a href={`mailto:${SITE.email}`}>{SITE.email}</a>;
  return (
    <main className="pg-privacy">
      <section className="page-hero wrap" data-screen-label="01 Privacy Hero">
        <div className="counter rv">
          <b>01</b>
          <b>01</b>
        </div>
        <h1 className="h1 rv d1">Privacy</h1>
        <p className="lede rv d2">
          How nowaki visuals collects, uses and looks after your personal information.{' '}
          <span className="updated">
            Last updated <time dateTime={LAST_UPDATED.iso}>{LAST_UPDATED.label}</time>.
          </span>
        </p>
      </section>

      <section className="wrap" data-screen-label="02 Policy" style={{ paddingBottom: 'var(--sec)' }}>
        <div className="policy rv">
          <h2 className="h3">Who we are</h2>
          <p>
            nowaki visuals is an events photography and videography business in Naarm / Melbourne, run by Seigo Suzuki
            (ABN 97 150 982 932). In this policy, “we” and “us” mean nowaki visuals.
          </p>
          <p>Questions about your privacy? Email us at {mail}.</p>

          <h2 className="h3">What we collect</h2>
          <ul>
            <li>
              <b>When you send an enquiry:</b> your name, email address, the package or services you’re interested in,
              your event date, your message, and which page of this site you came from.
            </li>
            <li>
              <b>If you have a client gallery account:</b> your email address and records of when you sign in, the
              photos you mark as favourites, and the list of albums you can open (we set that list).
            </li>
            <li>
              <b>If someone shares a guest link with you:</b> we don’t ask guests for any personal information.
            </li>
            <li>
              <b>When you book a time:</b> Cal.com collects your name, email address, the booking time and your
              answers to the booking questions.
            </li>
            <li>
              <b>Invoices and payments:</b> we invoice through Xero, and you pay through Stripe. Payment happens on
              Stripe’s or Xero’s own pages: your card details never reach this website.
            </li>
          </ul>

          <h2 className="h3">Why we use it</h2>
          <ul>
            <li>To answer your enquiry and prepare a quote.</li>
            <li>To deliver your photos and videos.</li>
            <li>To run bookings and invoicing.</li>
          </ul>

          <h2 className="h3">Where it’s stored</h2>
          <p>We use these services to run the website and the business:</p>
          <div className="tbl-scroll">
            <table className="tbl">
              <thead>
                <tr>
                  <th scope="col">Service</th>
                  <th scope="col">What it does</th>
                  <th scope="col">Where</th>
                </tr>
              </thead>
              <tbody>
                {PROVIDERS.map(([service, use, where]) => (
                  <tr key={service}>
                    <td>{service}</td>
                    <td>{use}</td>
                    <td>{where}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="h3">Sending information overseas</h2>
          <p>
            Some personal information is disclosed to service providers in the United States (see the table above).
            Their support staff may also access it from other countries.
          </p>

          <h2 className="h3">How long we keep it</h2>
          <ul>
            <li>
              <b>Enquiries</b> stay in our inbox for as long as we need them to answer you, and for our business
              records.
            </li>
            <li>
              <b>Gallery photos</b> are available for you to download for 90 days (we may extend this). We keep them
              afterwards as our archive.
            </li>
            <li>
              <b>Website request logs</b> are kept briefly by our host, from 1 hour to 1 day.
            </li>
          </ul>

          <h2 className="h3">Cookies</h2>
          <p>
            The public pages of this site set no cookies and use no analytics or advertising trackers. The client
            gallery uses essential sign-in cookies only (from Clerk). Cal.com and Stripe set their own essential and
            security cookies on their pages.
          </p>

          <h2 className="h3">Your rights</h2>
          <p>
            You can ask to see, correct or delete the personal information we hold about you by emailing {mail}.
          </p>
          <p>
            If you have a complaint about how we handled your information, please contact us first so we can put it
            right. If you’re not satisfied with our answer, you can complain to the{' '}
            <a href="https://www.oaic.gov.au/" target="_blank" rel="noopener">
              Office of the Australian Information Commissioner (OAIC)
            </a>
            .
          </p>
        </div>
      </section>
    </main>
  );
}
