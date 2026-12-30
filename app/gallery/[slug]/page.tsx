import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getViewer, signedInAccess } from '@/lib/access';
import { getAlbumWithPhotos, listFavourites } from '@/lib/gallery/repo';
import { buildGalleryView } from '@/lib/gallery/view';
import { getStorage, storageDriver } from '@/lib/storage';
import Gallery from './Gallery';
import './page.css';

// Private client gallery: only the album's clients (by verified email) and admins can open it.
// Signed photo links are generated per request, so this page is never cached or indexed.
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata(): Promise<Metadata> {
  // Generic title: an album's name is only shown to people allowed to open it.
  return {
    title: { absolute: 'Your gallery — nowaki visuals' },
    robots: { index: false, follow: false },
  };
}

export default async function GalleryPage({ params }: Props) {
  if (!storageDriver()) notFound();
  const data = await getAlbumWithPhotos((await params).slug);
  const viewer = await getViewer();
  // Same answer for "no such album" and "not yours", so album links can't be guessed.
  const access = data && (await signedInAccess(viewer, data.album.id));
  if (!data || !access || !viewer) return <NoAccess emails={viewer?.emails ?? []} />;
  const [view, favourites] = await Promise.all([buildGalleryView(getStorage(), data.album, data.photos, access), listFavourites(viewer.userId, data.album.id)]);
  return (
    <main className="pg-gallery">
      <Gallery view={view} favourites={favourites} />
    </main>
  );
}

function NoAccess({ emails }: { emails: string[] }) {
  return (
    <main className="pg-gallery">
      <section className="page-hero wrap" style={{ paddingBottom: 'var(--sec)' }}>
        <h1 className="h1">Gallery not found</h1>
        <p className="lede" style={{ maxWidth: 640 }}>
          This gallery isn’t linked to {emails.length ? <b>{emails.join(', ')}</b> : 'your account'}. Sign in with the email address you gave
          nowaki visuals, or contact us and we’ll sort it out.
        </p>
        <div className="btn-row" style={{ marginTop: 40 }}>
          <Link className="btn" href="/contact">
            Contact us
          </Link>
        </div>
      </section>
    </main>
  );
}
