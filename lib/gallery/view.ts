// What the gallery page sends to the browser: photo sizes plus short-lived signed links.
// Storage keys stay on the server.
import type { Storage } from '../storage/types.ts';
import { canSeePhoto, downloadLevel, downloadsOpen, visibleSets, type Access, type DownloadLevel, type GuestPermission } from './policy.ts';
import type { Album, Photo } from './types.ts';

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
  /** Links are only present for the sizes this viewer may download right now. */
  download: DownloadLinks & { originalMb: number; webBytes: number; originalBytes: number };
};

export type GalleryView = {
  id: string;
  slug: string;
  title: string;
  date: string;
  category: string;
  /** Last day clients and guests can download (Melbourne date). */
  downloadsUntil: string;
  /** The download window has passed (admins can still download). */
  downloadsEnded: boolean;
  /** What this viewer may download now. */
  downloads: DownloadLevel;
  viewer: Access['kind'];
  /** For guests: what their link allows (before the download window is applied). */
  guestPermission: GuestPermission | null;
  sets: string[];
  cover: GalleryPhoto | null;
  photos: GalleryPhoto[];
};

function baseName(filename: string) {
  return filename.replace(/\.[^.]+$/, '') || 'photo';
}

export type DownloadLinks = { web?: string; original?: string };

/** Signed links for the downloads allowed at this level (web-size JPEG; the untouched original only for "full"). */
export async function downloadLinks(storage: Storage, p: Photo, level: DownloadLevel): Promise<DownloadLinks> {
  if (level === 'none') return {};
  const [web, original] = await Promise.all([
    storage.signGet(p.variants.dl.key, { downloadName: `${baseName(p.filename)}-web.jpg` }),
    level === 'full' ? storage.signGet(p.original.key, { downloadName: p.filename }) : undefined,
  ]);
  return original ? { web, original } : { web };
}

/**
 * Everything the gallery page needs, for this viewer only: guests get just the photos of the sets
 * their link shows, and download links are only signed for what the viewer may download now.
 */
export async function buildGalleryView(storage: Storage, album: Album, photos: Photo[], access: Access, now = new Date()): Promise<GalleryView> {
  const level = downloadLevel(access, album.downloadsUntil, now);
  const view = await Promise.all(
    photos
      .filter((p) => canSeePhoto(access, p))
      .map(async (p): Promise<GalleryPhoto> => {
        const v = p.variants;
        const [sm, md, lg, links] = await Promise.all([
          storage.signGet(v.sm.key),
          storage.signGet(v.md.key),
          storage.signGet(v.lg.key),
          downloadLinks(storage, p, level),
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
  const sets = visibleSets(access, album.sets).filter((s) => view.some((p) => p.set === s));
  return {
    id: album.id,
    slug: album.slug,
    title: album.title,
    date: album.date,
    category: album.category,
    downloadsUntil: album.downloadsUntil,
    downloadsEnded: !downloadsOpen(album.downloadsUntil, now),
    downloads: level,
    viewer: access.kind,
    guestPermission: access.kind === 'guest' ? access.permission : null,
    sets,
    cover: view.find((p) => p.id === album.coverPhotoId) ?? view[0] ?? null,
    photos: view,
  };
}
