// What the gallery page sends to the browser: photo sizes plus short-lived signed links.
// Storage keys stay on the server.
import type { Storage } from '../storage/types.ts';
import type { Album, Photo } from './types.ts';

/** Private online gallery: 90-day download access (see lib/packages.ts). */
export const ACCESS_DAYS = 90;

export type GalleryPhoto = {
  id: string;
  set: string;
  name: string;
  w: number;
  h: number;
  blur: string;
  sm: { url: string; w: number };
  md: { url: string; w: number };
  lg: { url: string; w: number; h: number };
  download: DownloadLinks & { originalMb: number; webBytes: number; originalBytes: number };
};

export type GalleryView = {
  id: string;
  slug: string;
  title: string;
  date: string;
  category: string;
  /** Last day downloads are offered: 90 days after the album was delivered (package terms). */
  availableUntil: string;
  sets: string[];
  cover: GalleryPhoto | null;
  photos: GalleryPhoto[];
};

function baseName(filename: string) {
  return filename.replace(/\.[^.]+$/, '') || 'photo';
}

export type DownloadLinks = { web: string; original: string };

/** Signed links for the two downloads of a photo (web-size JPEG and the untouched original). */
export async function downloadLinks(storage: Storage, p: Photo): Promise<DownloadLinks> {
  const [web, original] = await Promise.all([
    storage.signGet(p.variants.dl.key, { downloadName: `${baseName(p.filename)}-web.jpg` }),
    storage.signGet(p.original.key, { downloadName: p.filename }),
  ]);
  return { web, original };
}

export async function buildGalleryView(storage: Storage, album: Album, photos: Photo[]): Promise<GalleryView> {
  const view = await Promise.all(
    photos.map(async (p): Promise<GalleryPhoto> => {
      const v = p.variants;
      const [sm, md, lg, links] = await Promise.all([
        storage.signGet(v.sm.key),
        storage.signGet(v.md.key),
        storage.signGet(v.lg.key),
        downloadLinks(storage, p),
      ]);
      return {
        id: p.id,
        set: p.set,
        name: p.filename,
        w: p.width,
        h: p.height,
        blur: p.blur,
        sm: { url: sm, w: v.sm.width },
        md: { url: md, w: v.md.width },
        lg: { url: lg, w: v.lg.width, h: v.lg.height },
        download: {
          ...links,
          originalMb: Math.round((p.original.bytes / 1048576) * 10) / 10,
          webBytes: v.dl.bytes,
          originalBytes: p.original.bytes,
        },
      };
    }),
  );
  // Only list sets that have photos, in the album's order.
  const sets = album.sets.filter((s) => view.some((p) => p.set === s));
  return {
    id: album.id,
    slug: album.slug,
    title: album.title,
    date: album.date,
    category: album.category,
    availableUntil: new Date(new Date(album.createdAt).getTime() + ACCESS_DAYS * 86400000).toISOString().slice(0, 10),
    sets,
    cover: view.find((p) => p.id === album.coverPhotoId) ?? view[0] ?? null,
    photos: view,
  };
}
