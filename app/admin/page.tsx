import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getViewer } from '@/lib/access';
import { listAlbums } from '@/lib/gallery/repo';
import ClientList from './ClientList';
import './page.css';

export const metadata: Metadata = { title: { absolute: 'Clients — nowaki visuals' }, robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

// Seigo's starting point: every client album, searchable. Signed-out visitors are sent to sign-in by
// proxy.ts; signed-in non-admins get a 404.
export default async function AdminPage() {
  if (!(await getViewer())?.admin) notFound();
  const albums = await listAlbums();
  return (
    <main className="pg-admin">
      <section className="page-hero wrap">
        <div className="counter rv">
          <b>
            <i className="bx bxs-lock-alt"></i>
          </b>
          <b>Admin</b>
        </div>
        <h1 className="h1 rv d1">Clients &amp; albums</h1>
        <div className="btn-row rv d2" style={{ marginTop: 32 }}>
          <Link className="btn" href="/admin/upload?new=1">
            <i className="bx bx-plus"></i> New album
          </Link>
          <Link className="btn light" href="/admin/upload">
            <i className="bx bx-cloud-upload"></i> Upload photos
          </Link>
        </div>
      </section>
      <section className="wrap" style={{ paddingBottom: 'var(--sec)' }}>
        <ClientList
          albums={albums.map((a) => ({
            slug: a.slug,
            title: a.title,
            date: a.date,
            category: a.category,
            clients: a.clients,
            photoCount: a.photoCount,
            lastUploadAt: a.lastUploadAt,
          }))}
        />
      </section>
    </main>
  );
}
