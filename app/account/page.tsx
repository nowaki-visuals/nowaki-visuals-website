import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getViewer } from '@/lib/access';
import { afterSignIn } from '@/lib/gallery/policy';
import { listClientAlbums } from '@/lib/gallery/repo';
import './page.css';

export const metadata: Metadata = { title: { absolute: 'Your galleries — nowaki visuals' }, robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const day = (ymd: string) => new Date(`${ymd}T00:00:00`).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });

// Where sign-in lands. Seigo (admin) goes straight to his album list; a client with one gallery goes
// straight to it. Everyone else sees their galleries here, or a note that none are ready yet.
export default async function AccountPage() {
  const viewer = await getViewer();
  if (!viewer) redirect('/sign-in?redirect_url=/account');
  const albums = viewer.admin ? [] : await listClientAlbums(viewer.emails);
  const next = afterSignIn(viewer.admin, albums.map((a) => a.slug));
  if (next) redirect(next);

  return (
    <main className="pg-account">
      <section className="page-hero wrap">
        <div className="counter rv">
          <b>
            <i className="bx bx-images"></i>
          </b>
          <b>Client area</b>
        </div>
        <h1 className="h1 rv d1">Your galleries</h1>
      </section>
      <section className="wrap" style={{ paddingBottom: 'var(--sec)' }}>
        {albums.length === 0 ? (
          <p className="acc-empty">
            There&apos;s no gallery for {viewer.emails[0] ?? 'this email'} yet. We&apos;ll email you a link when your photos are
            ready. If you were expecting one, make sure you signed in with the email you booked with, or{' '}
            <Link href="/contact">get in touch</Link>.
          </p>
        ) : (
          <ul className="acc-list">
            {albums.map((a) => (
              <li key={a.id}>
                <Link href={`/gallery/${a.slug}`}>
                  <span className="acc-title">
                    <b>{a.title}</b>
                    <small>
                      {a.category} · {day(a.date)}
                    </small>
                  </span>
                  <span className="acc-open">
                    Open <i className="bx bx-right-arrow-alt"></i>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
