// Interim photo index: one JSON file at .data/gallery.json.
// STOPGAP until the Neon Postgres + Prisma database exists. It only works on a machine with a
// persistent disk (local development), not on Vercel. The function signatures are what the
// database version will implement, so the routes and pages won't need to change.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { newId, slugify, type Album, type Photo } from './types.ts';

type Db = { albums: Album[]; photos: Photo[] };

function dbPath() {
  return path.resolve(process.env.DATA_DIR || '.data', 'gallery.json');
}

async function load(): Promise<Db> {
  try {
    return JSON.parse(await readFile(dbPath(), 'utf8'));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { albums: [], photos: [] };
    throw e;
  }
}

async function save(db: Db) {
  const p = dbPath();
  await mkdir(path.dirname(p), { recursive: true });
  const tmp = `${p}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, JSON.stringify(db, null, 1));
  await rename(tmp, p); // atomic: readers never see a half-written file
}

// Uploads complete in parallel; serialise read-modify-write so no photo is lost.
let queue: Promise<unknown> = Promise.resolve();
function mutate<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const db = await load();
    const out = await fn(db);
    await save(db);
    return out;
  });
  queue = run.catch(() => {});
  return run;
}

export function photoOrder(a: Photo, b: Photo) {
  return a.filename.localeCompare(b.filename, 'en', { numeric: true }) || a.createdAt.localeCompare(b.createdAt);
}

export async function listAlbums(): Promise<(Album & { photoCount: number })[]> {
  const db = await load();
  return db.albums
    .map((a) => ({ ...a, photoCount: db.photos.filter((p) => p.albumId === a.id).length }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function getAlbumBySlug(slug: string): Promise<Album | null> {
  return (await load()).albums.find((a) => a.slug === slug) ?? null;
}

export async function getAlbumWithPhotos(slug: string): Promise<{ album: Album; photos: Photo[] } | null> {
  const db = await load();
  const album = db.albums.find((a) => a.slug === slug);
  if (!album) return null;
  return { album, photos: db.photos.filter((p) => p.albumId === album.id).sort(photoOrder) };
}

export async function createAlbum(input: { title: string; date: string; category: string; sets: string[] }): Promise<Album> {
  return mutate((db) => {
    const base = slugify(input.title);
    let slug = base;
    for (let n = 2; db.albums.some((a) => a.slug === slug); n++) slug = `${base}-${n}`;
    const album: Album = {
      id: newId(),
      slug,
      title: input.title,
      date: input.date,
      category: input.category,
      sets: input.sets.length ? input.sets : ['Highlights'],
      createdAt: new Date().toISOString(),
    };
    db.albums.push(album);
    return album;
  });
}

export async function addPhoto(photo: Photo): Promise<Photo> {
  return mutate((db) => {
    const album = db.albums.find((a) => a.id === photo.albumId);
    if (!album) throw new Error('Album not found');
    db.photos = db.photos.filter((p) => p.id !== photo.id); // re-processing replaces the record
    db.photos.push(photo);
    if (!album.sets.includes(photo.set)) album.sets.push(photo.set);
    if (!album.coverPhotoId) album.coverPhotoId = photo.id;
    return photo;
  });
}

export async function getPhoto(id: string): Promise<Photo | null> {
  return (await load()).photos.find((p) => p.id === id) ?? null;
}

/** Move a photo to another set of its album. */
export async function movePhoto(id: string, set: string): Promise<Photo> {
  return mutate((db) => {
    const photo = db.photos.find((p) => p.id === id);
    if (!photo) throw new Error('Photo not found');
    const album = db.albums.find((a) => a.id === photo.albumId)!;
    if (!album.sets.includes(set)) throw new Error('Unknown set');
    photo.set = set;
    return photo;
  });
}

export async function setCover(id: string): Promise<Album> {
  return mutate((db) => {
    const photo = db.photos.find((p) => p.id === id);
    if (!photo) throw new Error('Photo not found');
    const album = db.albums.find((a) => a.id === photo.albumId)!;
    album.coverPhotoId = photo.id;
    return album;
  });
}

/**
 * Remove a photo's record and return it, so the caller can delete its files.
 * If it was the cover, the album's first remaining photo becomes the cover.
 */
export async function deletePhoto(id: string): Promise<Photo | null> {
  return mutate((db) => {
    const photo = db.photos.find((p) => p.id === id);
    if (!photo) return null;
    db.photos = db.photos.filter((p) => p.id !== id);
    const album = db.albums.find((a) => a.id === photo.albumId);
    if (album && album.coverPhotoId === id) {
      album.coverPhotoId = db.photos.filter((p) => p.albumId === album.id).sort(photoOrder)[0]?.id;
    }
    return photo;
  });
}
