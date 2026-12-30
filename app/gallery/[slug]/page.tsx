import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getViewer, guestAccess, signedInAccess } from '@/lib/access';
import { getAlbumWithPhotos, listFavourites } from '@/lib/gallery/repo';
import { buildGalleryView } from '@/lib/gallery/view';
import { getStorage, storageDriver } from '@/lib/storage';
import Gallery from './Gallery';
import './page.css';

// Private client gallery: the album's clients (by verified email) and admins can open it, and
// guests with the album's guest link (?g=<token>) while the client keeps it on.
// Signed photo links are generated per request, so this page is never cached or indexed.
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ [key: string]: string | string[] | undefined }> };

export async function generateMetadata(): Promise<Metadata> {
  // Generic title: an album's name is only shown to people allowed to open it.
  return {
    title: { absolute: 'Your gallery — nowaki visuals' },
    robots: { index: false, follow: false },
  };
}

export default async function GalleryPage({ params, searchParams }: Props) {
  if (!storageDriver()) notFound();
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const token = typeof query.g === 'string' ? query.g : undefined;
  const data = await getAlbumWithPhotos(slug);
  const viewer = await getViewer();
  // Signed in with access (client or admin) wins; otherwise the guest link, if there is one.
  const own = data && (await signedInAccess(viewer, data.album.id));
  const access = own ?? (data && token !== undefined ? await guestAccess(data.album.id, token) : null);
  if (!data || !access) {
    // Same answer for "no such album" and "not yours", so album links can't be guessed.
    return token !== undefined && !own ? <GuestLinkOff /> : <NoAccess emails={viewer?.emails ?? []} />;
  }
  const storage = getStorage();
  if (access.kind === 'guest') {
    const view = await buildGalleryView(storage, data.album, data.photos, access);
    return (
      <main className="pg-gallery">
        <Gallery view={view} favourites={[]} guestToken={token} />
      </main>
    );
  }
  const [view, favourites] = await Promise.all([buildGalleryView(storage, data.album, data.photos, access), listFavourites(viewer!.userId, data.album.id)]);
  return (
    <main className="pg-gallery">
      <Gallery view={view} favourites={favourites} />
    </main>
  );
}

function GuestLinkOff() {
  return (
    <main className="pg-gallery">
      <section className="page-hero wrap" style={{ paddingBottom: 'var(--sec)' }}>
        <h1 className="h1">This link isn’t working</h1>
        <p className="lede" style={{ maxWidth: 640 }}>
          The guest link may have been turned off or replaced with a new one. Ask the person who shared it for the current link.
        </p>
      </section>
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
