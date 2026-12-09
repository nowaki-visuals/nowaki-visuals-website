import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getAlbumWithPhotos } from '@/lib/gallery/repo';
import { buildGalleryView } from '@/lib/gallery/view';
import { getStorage, storageDriver } from '@/lib/storage';
import Gallery from './Gallery';
import './page.css';

// Private client gallery. Signed photo links are generated per request, so this page is never cached
// or indexed. TODO(gallery): access control (client login) arrives with Clerk + Neon.
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = storageDriver() ? await getAlbumWithPhotos((await params).slug) : null;
  return {
    title: { absolute: data ? `${data.album.title} — nowaki visuals` : 'Gallery — nowaki visuals' },
    robots: { index: false, follow: false },
  };
}

export default async function GalleryPage({ params }: Props) {
  if (!storageDriver()) notFound();
  const data = await getAlbumWithPhotos((await params).slug);
  if (!data) notFound();
  const view = await buildGalleryView(getStorage(), data.album, data.photos);
  return (
    <main className="pg-gallery">
      <Gallery view={view} />
    </main>
  );
}
