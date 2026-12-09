import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const dir = await mkdtemp(path.join(os.tmpdir(), 'nowaki-gallery-'));
process.env.DATA_DIR = dir;

const { slugify, keys, newId } = await import('../lib/gallery/types.ts');
const repo = await import('../lib/gallery/repo.ts');
const { ingestPhoto, IngestError } = await import('../lib/gallery/ingest.ts');
const { createLocalStorage } = await import('../lib/storage/local.ts');
const { buildGalleryView } = await import('../lib/gallery/view.ts');

test.after(() => rm(dir, { recursive: true, force: true }));

test('slugify', () => {
  assert.equal(slugify('Mia & Jonah’s Wedding'), 'mia-jonahs-wedding');
  assert.equal(slugify('  Café Opening — 2026! '), 'cafe-opening-2026');
  assert.equal(slugify('!!!'), 'album');
});

test('albums get unique slugs and a default set', async () => {
  const a = await repo.createAlbum({ title: 'Launch Night', date: '2026-12-01', category: 'Corporate', sets: [] });
  const b = await repo.createAlbum({ title: 'Launch Night', date: '2026-12-02', category: 'Corporate', sets: ['Stage'] });
  assert.equal(a.slug, 'launch-night');
  assert.equal(b.slug, 'launch-night-2');
  assert.deepEqual(a.sets, ['Highlights']);
  assert.equal((await repo.getAlbumBySlug('launch-night-2'))?.id, b.id);
});

test('parallel uploads: no photo record is lost', async () => {
  const album = await repo.createAlbum({ title: 'Parallel', date: '2026-12-03', category: 'Sport', sets: ['A'] });
  const v = { key: 'k', width: 1, height: 1, bytes: 1, contentType: 'image/webp' };
  await Promise.all(
    Array.from({ length: 25 }, (_, i) =>
      repo.addPhoto({
        id: newId(),
        albumId: album.id,
        set: i % 2 ? 'A' : 'B',
        filename: `IMG_${i + 1}.jpg`,
        width: 3,
        height: 2,
        original: { key: 'o', bytes: 1, contentType: 'image/jpeg' },
        variants: { sm: v, md: v, lg: v, dl: v },
        blur: '',
        createdAt: new Date().toISOString(),
      }),
    ),
  );
  const got = await repo.getAlbumWithPhotos('parallel');
  assert.equal(got?.photos.length, 25);
  assert.deepEqual(got?.album.sets, ['A', 'B'], 'new set names are added to the album');
  // camera order, not text order: IMG_2 before IMG_10
  assert.deepEqual(got?.photos.slice(0, 3).map((p) => p.filename), ['IMG_1.jpg', 'IMG_2.jpg', 'IMG_3.jpg']);
  assert.ok(got?.album.coverPhotoId);
});

test('ingest: original in storage → variants + record → gallery view with signed links', async () => {
  const storage = createLocalStorage();
  const album = await repo.createAlbum({ title: 'Ingest', date: '2026-12-04', category: 'Wedding', sets: ['Ceremony'] });
  const photoId = newId();
  const jpg = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#a87' } }).jpeg().toBuffer();
  await storage.put(keys.original(album.id, photoId, 'jpg'), jpg, 'image/jpeg');

  const photo = await ingestPhoto(storage, { album, photoId, contentType: 'image/jpeg', filename: 'MJ 001.jpg', set: '' });
  assert.equal(photo.set, 'Ceremony');
  assert.deepEqual([photo.width, photo.height], [3000, 2000]);
  for (const name of ['sm', 'md', 'lg', 'dl'] as const) assert.ok(await storage.head(photo.variants[name].key), name);

  const data = (await repo.getAlbumWithPhotos('ingest'))!;
  const view = await buildGalleryView(storage, data.album, data.photos);
  const p = view.photos[0];
  assert.equal(view.cover?.id, photoId);
  assert.deepEqual(view.sets, ['Ceremony']);
  assert.match(p.sm.url, /^\/api\/dev-storage\/albums\//);
  const dl = (u: string) => new URL(u, 'http://x').searchParams.get('dl');
  assert.equal(dl(p.download.web), 'MJ 001-web.jpg');
  assert.equal(dl(p.download.original), 'MJ 001.jpg');
  assert.ok(!JSON.stringify(view).includes('"key"'), 'storage keys are not sent to the browser');
  assert.match(view.availableUntil, /^\d{4}-\d{2}-\d{2}$/);
});

test('ingest refuses missing uploads and unsupported types', async () => {
  const storage = createLocalStorage();
  const album = (await repo.getAlbumBySlug('ingest'))!;
  await assert.rejects(ingestPhoto(storage, { album, photoId: newId(), contentType: 'image/jpeg', filename: 'x.jpg', set: '' }), IngestError);
  await assert.rejects(ingestPhoto(storage, { album, photoId: newId(), contentType: 'image/gif', filename: 'x.gif', set: '' }), IngestError);
});
