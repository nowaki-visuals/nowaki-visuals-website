import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getViewer } from '@/lib/access';
import Uploader from './Uploader';
import './page.css';

export const metadata: Metadata = { title: { absolute: 'Upload photos — nowaki visuals' }, robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

// Signed-out visitors are sent to sign-in by proxy.ts; signed-in non-admins get a 404.
export default async function UploadPage() {
  if (!(await getViewer())?.admin) notFound();
  return (
    <main className="pg-admin-upload">
      <section className="page-hero wrap">
        <div className="counter rv">
          <b>
            <i className="bx bxs-lock-alt"></i>
          </b>
          <Link href="/admin" className="up-back">
            <i className="bx bx-left-arrow-alt"></i> All clients
          </Link>
        </div>
        <h1 className="h1 rv d1">Upload photos</h1>
        <p className="lede rv d2">Originals go straight to storage. Each photo is then resized for the gallery, and its location data is removed.</p>
      </section>
      <section className="wrap" style={{ paddingBottom: 'var(--sec)' }}>
        <Uploader />
      </section>
    </main>
  );
}
