// Photo index: albums, photos and who may open them, in Postgres (Neon) via Prisma.
// Routes and pages only use the functions below, so the storage behind them can change freely.
import { db } from '../db.ts';
import { Prisma } from '../generated/prisma/client.ts';
import type { Album as AlbumRow, GuestLink as GuestLinkRow, Photo as PhotoRow } from '../generated/prisma/client.ts';
import { guestToken, isGuestToken, verifyGuestToken } from './guest.ts';
import { defaultDownloadsUntil, isDate, type GuestPermission } from './policy.ts';
import { newId, slugify, type Album, type Photo } from './types.ts';

const ymd = (d: Date) => d.toISOString().slice(0, 10);

function toAlbum(r: AlbumRow): Album {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    date: ymd(r.date),
    category: r.category,
    sets: r.sets,
    ...(r.coverPhotoId ? { coverPhotoId: r.coverPhotoId } : {}),
    downloadsUntil: ymd(r.downloadsUntil),
    createdAt: r.createdAt.toISOString(),
  };
}

function toPhoto(r: PhotoRow): Photo {
  return {
    id: r.id,
    albumId: r.albumId,
    set: r.set,
    filename: r.filename,
    width: r.width,
    height: r.height,
    original: r.original as Photo['original'],
    variants: r.variants as Photo['variants'],
    blur: r.blur,
    createdAt: r.createdAt.toISOString(),
  };
}

export function photoOrder(a: Photo, b: Photo) {
  return a.filename.localeCompare(b.filename, 'en', { numeric: true }) || a.createdAt.localeCompare(b.createdAt);
}

export type AlbumSummary = Album & { photoCount: number; clients: string[]; lastUploadAt: string | null };

export async function listAlbums(): Promise<AlbumSummary[]> {
  const [rows, latest] = await Promise.all([
    db().album.findMany({
      include: { _count: { select: { photos: true } }, clients: { select: { email: true }, orderBy: { createdAt: 'asc' } } },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    }),
    db().photo.groupBy({ by: ['albumId'], _max: { createdAt: true } }),
  ]);
  const last = new Map(latest.map((l) => [l.albumId, l._max.createdAt?.toISOString() ?? null]));
  return rows.map(({ _count, clients, ...r }) => ({
    ...toAlbum(r),
    photoCount: _count.photos,
    clients: clients.map((c) => c.email),
    lastUploadAt: last.get(r.id) ?? null,
  }));
}

export async function getAlbumBySlug(slug: string): Promise<Album | null> {
  const r = await db().album.findUnique({ where: { slug } });
  return r ? toAlbum(r) : null;
}

export async function getAlbumWithPhotos(slug: string): Promise<{ album: Album; photos: Photo[] } | null> {
  const r = await db().album.findUnique({ where: { slug }, include: { photos: true } });
  if (!r) return null;
  const { photos, ...album } = r;
  return { album: toAlbum(album), photos: photos.map(toPhoto).sort(photoOrder) };
}

const isUniqueViolation = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

export async function createAlbum(input: { title: string; date: string; category: string; sets: string[] }): Promise<Album> {
  const base = slugify(input.title);
  // Two albums created at the same moment can pick the same slug; the unique index catches it, so try again.
  for (let attempt = 0; ; attempt++) {
    const taken = new Set(
      (await db().album.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((a) => a.slug),
    );
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    try {
      const r = await db().album.create({
        data: {
          id: newId(),
          slug,
          title: input.title,
          date: new Date(`${input.date}T00:00:00Z`),
          category: input.category,
          sets: input.sets.length ? input.sets : ['Highlights'],
          downloadsUntil: new Date(`${defaultDownloadsUntil()}T00:00:00Z`),
        },
      });
      return toAlbum(r);
    } catch (e) {
      if (!isUniqueViolation(e) || attempt >= 4) throw e;
    }
  }
}

export async function addPhoto(photo: Photo): Promise<Photo> {
  const data = {
    albumId: photo.albumId,
    set: photo.set,
    filename: photo.filename,
    width: photo.width,
    height: photo.height,
    original: photo.original,
    variants: photo.variants,
    blur: photo.blur,
    createdAt: new Date(photo.createdAt),
  };
  try {
    // One batch transaction (not an interactive one): many uploads finish at once, and this holds
    // a connection only for the three statements.
    const [r] = await db().$transaction([
      // Re-processing replaces the record.
      db().photo.upsert({ where: { id: photo.id }, create: { id: photo.id, ...data }, update: data }),
      // Single-statement updates, so parallel uploads can't overwrite each other's set or cover.
      db().$executeRaw`UPDATE "Album" SET "sets" = array_append("sets", ${photo.set})
        WHERE "id" = ${photo.albumId} AND NOT (${photo.set} = ANY("sets"))`,
      db().$executeRaw`UPDATE "Album" SET "coverPhotoId" = ${photo.id}
        WHERE "id" = ${photo.albumId} AND "coverPhotoId" IS NULL`,
    ]);
    return toPhoto(r);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003') throw new Error('Album not found');
    throw e;
  }
}

export async function getPhoto(id: string): Promise<Photo | null> {
  const r = await db().photo.findUnique({ where: { id } });
  return r ? toPhoto(r) : null;
}

/** Move a photo to another set of its album. */
export async function movePhoto(id: string, set: string): Promise<Photo> {
  const r = await db().photo.findUnique({ where: { id }, include: { album: { select: { sets: true } } } });
  if (!r) throw new Error('Photo not found');
  if (!r.album.sets.includes(set)) throw new Error('Unknown set');
  return toPhoto(await db().photo.update({ where: { id }, data: { set } }));
}

export async function setCover(id: string): Promise<Album> {
  const photo = await db().photo.findUnique({ where: { id }, select: { albumId: true } });
  if (!photo) throw new Error('Photo not found');
  return toAlbum(await db().album.update({ where: { id: photo.albumId }, data: { coverPhotoId: id } }));
}

/**
 * Remove a photo's record and return it, so the caller can delete its files.
 * If it was the cover, the album's first remaining photo becomes the cover.
 */
export async function deletePhoto(id: string): Promise<Photo | null> {
  return db().$transaction(async (tx) => {
    const r = await tx.photo.findUnique({ where: { id } });
    if (!r) return null;
    await tx.photo.delete({ where: { id } });
    const album = await tx.album.findUnique({ where: { id: r.albumId }, select: { coverPhotoId: true } });
    if (album?.coverPhotoId === id) {
      const rest = await tx.photo.findMany({ where: { albumId: r.albumId }, select: { id: true, filename: true, createdAt: true } });
      const first = rest
        .map((p) => ({ ...p, createdAt: p.createdAt.toISOString() }))
        .sort((a, b) => photoOrder(a as Photo, b as Photo))[0];
      await tx.album.update({ where: { id: r.albumId }, data: { coverPhotoId: first?.id ?? null } });
    }
    return toPhoto(r);
  });
}

/** Change the last day clients and guests can download (YYYY-MM-DD, Melbourne date). */
export async function setDownloadsUntil(albumId: string, until: string): Promise<Album> {
  if (!isDate(until)) throw new Error('Invalid date');
  return toAlbum(await db().album.update({ where: { id: albumId }, data: { downloadsUntil: new Date(`${until}T00:00:00Z`) } }));
}

// ── Client access ────────────────────────────────────────────────────────────

/** Lowercase, trim, drop anything that isn't an email address, remove duplicates. */
export function cleanEmails(list: unknown[]): string[] {
  const ok = list
    .map((e) => (typeof e === 'string' ? e.trim().toLowerCase() : ''))
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 254);
  return [...new Set(ok)];
}

export async function getAlbumClients(albumId: string): Promise<string[]> {
  const rows = await db().albumClient.findMany({ where: { albumId }, orderBy: { createdAt: 'asc' }, select: { email: true } });
  return rows.map((r) => r.email);
}

/**
 * Replace the album's client list. If anyone is removed, the album's guest link is replaced and
 * switched off (its settings are kept), so a link the removed person made or copied stops working.
 * The remaining clients can turn it back on, which gives them the new link.
 */
export async function setAlbumClients(albumId: string, emails: string[]): Promise<string[]> {
  const list = cleanEmails(emails);
  await db().$transaction(async (tx) => {
    const removed = await tx.albumClient.deleteMany({ where: { albumId, email: { notIn: list } } });
    await tx.albumClient.createMany({ data: list.map((email) => ({ albumId, email })), skipDuplicates: true });
    if (removed.count > 0) {
      await tx.guestLink.updateMany({
        where: { albumId },
        data: { version: { increment: 1 }, tokenIssuedAt: new Date(), enabled: false },
      });
    }
  });
  return getAlbumClients(albumId);
}

export async function isAlbumClient(albumId: string, emails: string[]): Promise<boolean> {
  if (!emails.length) return false;
  return (await db().albumClient.count({ where: { albumId, email: { in: emails.map((e) => e.toLowerCase()) } } })) > 0;
}

/** Albums the person is a client of (by verified email), newest event first. */
export async function listClientAlbums(emails: string[]): Promise<Album[]> {
  if (!emails.length) return [];
  const rows = await db().album.findMany({
    where: { clients: { some: { email: { in: emails.map((e) => e.toLowerCase()) } } } },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
  });
  return rows.map(toAlbum);
}

// ── Favourites (per signed-in person, synced across their devices) ───────────

/** Ids of the photos this person has favourited in the album. */
export async function listFavourites(userId: string, albumId: string): Promise<string[]> {
  const rows = await db().favourite.findMany({ where: { userId, albumId }, orderBy: { createdAt: 'asc' }, select: { photoId: true } });
  return rows.map((r) => r.photoId);
}

/** Add or remove one favourite. Returns false if the photo isn't in this album. Repeating it is harmless. */
export async function setFavourite(userId: string, albumId: string, photoId: string, favourite: boolean): Promise<boolean> {
  const photo = await db().photo.findFirst({ where: { id: photoId, albumId }, select: { id: true } });
  if (!photo) return false;
  if (favourite) {
    await db().favourite.createMany({ data: [{ userId, albumId, photoId }], skipDuplicates: true });
  } else {
    await db().favourite.deleteMany({ where: { userId, photoId } });
  }
  return true;
}

/** Add many favourites at once (e.g. ones saved in a browser before favourites moved to the database). Unknown ids are skipped. */
export async function addFavourites(userId: string, albumId: string, photoIds: string[]): Promise<string[]> {
  const ids = [...new Set(photoIds.filter((id) => typeof id === 'string' && id.length <= 64))];
  if (ids.length) {
    const found = await db().photo.findMany({ where: { albumId, id: { in: ids } }, select: { id: true } });
    await db().favourite.createMany({ data: found.map((p) => ({ userId, albumId, photoId: p.id })), skipDuplicates: true });
  }
  return listFavourites(userId, albumId);
}

// ── Guest link (one per album; the client turns it on and sets what guests can do) ──

export type GuestLinkInfo = {
  enabled: boolean;
  permission: GuestPermission;
  /** Sets guests can see; empty = all */
  sets: string[];
  /** Bumped by "Reset link"; the token is derived from it (lib/gallery/guest.ts) */
  version: number;
  /** The current link's token (for the album's clients and admins to copy), or null if guest links aren't set up */
  token: string | null;
  /** When the current link was made (changes on reset) */
  issuedAt: string;
};

function toGuestLink(r: GuestLinkRow): GuestLinkInfo {
  return {
    enabled: r.enabled,
    permission: r.permission,
    sets: r.sets,
    version: r.version,
    token: guestToken(r.albumId, r.version),
    issuedAt: r.tokenIssuedAt.toISOString(),
  };
}

export async function getGuestLink(albumId: string): Promise<GuestLinkInfo | null> {
  const r = await db().guestLink.findUnique({ where: { albumId } });
  return r ? toGuestLink(r) : null;
}

export type GuestLinkChange = { enabled?: boolean; permission?: GuestPermission; sets?: string[] };

/**
 * Change the album's guest link; creates it (version 1, view only, all sets) the first time.
 * Set names that aren't in the album are dropped. Turning it off and on keeps the same link.
 */
export async function saveGuestLink(albumId: string, change: GuestLinkChange): Promise<GuestLinkInfo> {
  const album = await db().album.findUnique({ where: { id: albumId }, select: { sets: true } });
  if (!album) throw new Error('Album not found');
  const data = {
    ...(change.enabled !== undefined ? { enabled: change.enabled } : {}),
    ...(change.permission !== undefined ? { permission: change.permission } : {}),
    ...(change.sets !== undefined ? { sets: album.sets.filter((s) => change.sets!.includes(s)) } : {}),
  };
  return toGuestLink(await db().guestLink.upsert({ where: { albumId }, create: { albumId, ...data }, update: data }));
}

/** Give the album a new guest link (turned on, settings kept). The old link stops working at once. */
export async function resetGuestLink(albumId: string): Promise<GuestLinkInfo> {
  const r = await db().guestLink.upsert({
    where: { albumId },
    create: { albumId },
    update: { version: { increment: 1 }, tokenIssuedAt: new Date(), enabled: true },
  });
  return toGuestLink(r);
}

/** The album's guest link, if this token is its current one and the link is switched on. */
export async function findGuestLink(albumId: string, token: unknown): Promise<GuestLinkInfo | null> {
  if (!isGuestToken(token)) return null;
  const r = await db().guestLink.findUnique({ where: { albumId } });
  return r && r.enabled && verifyGuestToken(albumId, r.version, token) ? toGuestLink(r) : null;
}
