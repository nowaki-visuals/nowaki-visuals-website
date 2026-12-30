import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

import { skipWithoutDb, useTestDatabase } from './helpers/db.ts';

const dir = await mkdtemp(path.join(os.tmpdir(), 'nowaki-gallery-'));
process.env.DATA_DIR = dir; // local photo storage
process.env.GUEST_LINK_SECRET ||= 'test-only-guest-link-secret';
const disconnect = await useTestDatabase();

const { slugify, keys, newId } = await import('../lib/gallery/types.ts');
const repo = await import('../lib/gallery/repo.ts');
const { ingestPhoto, IngestError } = await import('../lib/gallery/ingest.ts');
const { createLocalStorage } = await import('../lib/storage/local.ts');
const { buildGalleryView } = await import('../lib/gallery/view.ts');

test.after(async () => {
  await disconnect();
  await rm(dir, { recursive: true, force: true });
});

test('slugify', () => {
  assert.equal(slugify('Mia & Jonah’s Wedding'), 'mia-jonahs-wedding');
  assert.equal(slugify('  Café Opening — 2026! '), 'cafe-opening-2026');
  assert.equal(slugify('!!!'), 'album');
});

test('albums get unique slugs and a default set', { skip: skipWithoutDb }, async () => {
  const a = await repo.createAlbum({ title: 'Launch Night', date: '2026-12-01', category: 'Corporate', sets: [] });
  const b = await repo.createAlbum({ title: 'Launch Night', date: '2026-12-02', category: 'Corporate', sets: ['Stage'] });
  assert.equal(a.slug, 'launch-night');
  assert.equal(b.slug, 'launch-night-2');
  assert.deepEqual(a.sets, ['Highlights']);
  assert.equal((await repo.getAlbumBySlug('launch-night-2'))?.id, b.id);
});

test('parallel uploads: no photo record is lost', { skip: skipWithoutDb }, async () => {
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

test('ingest: original in storage → variants + record → gallery view with signed links', { skip: skipWithoutDb }, async () => {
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
  const view = await buildGalleryView(storage, data.album, data.photos, { kind: 'client' });
  const p = view.photos[0];
  assert.equal(view.cover?.id, photoId);
  assert.deepEqual(view.sets, ['Ceremony']);
  assert.match(p.sm.url, /^\/api\/dev-storage\/albums\//);
  const dl = (u: string) => new URL(u, 'http://x').searchParams.get('dl');
  assert.equal(dl(p.download.web!), 'MJ 001-web.jpg');
  assert.equal(dl(p.download.original!), 'MJ 001.jpg');
  assert.ok(!JSON.stringify(view).includes('"key"'), 'storage keys are not sent to the browser');
  assert.match(view.downloadsUntil, /^\d{4}-\d{2}-\d{2}$/);
});

test('ingest refuses missing uploads and unsupported types', { skip: skipWithoutDb }, async () => {
  const storage = createLocalStorage();
  const album = (await repo.getAlbumBySlug('ingest'))!;
  await assert.rejects(ingestPhoto(storage, { album, photoId: newId(), contentType: 'image/jpeg', filename: 'x.jpg', set: '' }), IngestError);
  await assert.rejects(ingestPhoto(storage, { album, photoId: newId(), contentType: 'image/gif', filename: 'x.gif', set: '' }), IngestError);
});

test('rejected uploads are removed from storage', { skip: skipWithoutDb }, async () => {
  const storage = createLocalStorage();
  const album = (await repo.getAlbumBySlug('ingest'))!;
  const photoId = newId();
  const key = keys.original(album.id, photoId, 'jpg');
  await storage.put(key, Buffer.from('not really a jpeg'), 'image/jpeg');
  await assert.rejects(ingestPhoto(storage, { album, photoId, contentType: 'image/jpeg', filename: 'fake.jpg', set: '' }));
  assert.equal(await storage.head(key), null);
});

test('move, set cover, delete (cover falls back to the next photo)', { skip: skipWithoutDb }, async () => {
  const storage = createLocalStorage();
  const album = await repo.createAlbum({ title: 'Manage', date: '2026-12-05', category: 'Wedding', sets: ['Ceremony', 'Reception'] });
  const jpg = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#789' } }).jpeg().toBuffer();
  const ids: string[] = [];
  for (const name of ['A_1.jpg', 'A_2.jpg', 'A_3.jpg']) {
    const photoId = newId();
    await storage.put(keys.original(album.id, photoId, 'jpg'), jpg, 'image/jpeg');
    await ingestPhoto(storage, { album, photoId, contentType: 'image/jpeg', filename: name, set: 'Ceremony' });
    ids.push(photoId);
  }
  assert.equal((await repo.getAlbumBySlug('manage'))?.coverPhotoId, ids[0], 'first upload becomes the cover');

  await repo.movePhoto(ids[2], 'Reception');
  assert.equal((await repo.getPhoto(ids[2]))?.set, 'Reception');
  await assert.rejects(repo.movePhoto(ids[2], 'Not a set'), /Unknown set/);

  await repo.setCover(ids[1]);
  assert.equal((await repo.getAlbumBySlug('manage'))?.coverPhotoId, ids[1]);

  const removed = await repo.deletePhoto(ids[1]);
  for (const k of [removed!.original.key, ...Object.values(removed!.variants).map((v) => v.key)]) await storage.delete(k);
  const after = (await repo.getAlbumWithPhotos('manage'))!;
  assert.deepEqual(after.photos.map((p) => p.id), [ids[0], ids[2]]);
  assert.equal(after.album.coverPhotoId, ids[0], 'deleting the cover picks the next photo');
  assert.equal(await storage.head(removed!.variants.lg.key), null, 'files are gone');
  assert.equal(await repo.deletePhoto(ids[1]), null, 'deleting twice is harmless');
  await storage.delete(removed!.variants.lg.key); // missing file: no error
});

test('client emails are cleaned', () => {
  assert.deepEqual(repo.cleanEmails([' Alex@Example.com ', 'alex@example.com', 'not-an-email', 42, 'sam@x.co']), ['alex@example.com', 'sam@x.co']);
});

test('album clients: only listed emails can open, list can be replaced', { skip: skipWithoutDb }, async () => {
  const a = await repo.createAlbum({ title: 'Access', date: '2026-12-06', category: 'Wedding', sets: [] });
  const b = await repo.createAlbum({ title: 'Other', date: '2026-12-06', category: 'Wedding', sets: [] });
  assert.deepEqual(await repo.setAlbumClients(a.id, ['Alex@Example.com', 'sam@example.com']), ['alex@example.com', 'sam@example.com']);
  assert.equal(await repo.isAlbumClient(a.id, ['ALEX@example.com']), true, 'case does not matter');
  assert.equal(await repo.isAlbumClient(b.id, ['alex@example.com']), false, 'only their own album');
  assert.equal(await repo.isAlbumClient(a.id, []), false);
  await repo.setAlbumClients(a.id, ['sam@example.com']);
  assert.equal(await repo.isAlbumClient(a.id, ['alex@example.com']), false, 'removed client loses access');
  assert.deepEqual((await repo.listAlbums()).find((x) => x.id === a.id)?.clients, ['sam@example.com']);
});

/** A photo record without files, for tests that only need the database. */
async function fakePhoto(albumId: string, set: string, filename: string) {
  const v = { key: 'k', width: 1, height: 1, bytes: 1, contentType: 'image/webp' };
  return repo.addPhoto({
    id: newId(),
    albumId,
    set,
    filename,
    width: 3,
    height: 2,
    original: { key: 'o', bytes: 1, contentType: 'image/jpeg' },
    variants: { sm: v, md: v, lg: v, dl: v },
    blur: '',
    createdAt: new Date().toISOString(),
  });
}

test('favourites: per person and album, repeat-safe, import skips unknown photos', { skip: skipWithoutDb }, async () => {
  const a = await repo.createAlbum({ title: 'Favs', date: '2026-12-07', category: 'Wedding', sets: ['One'] });
  const b = await repo.createAlbum({ title: 'Favs other', date: '2026-12-07', category: 'Wedding', sets: ['One'] });
  const [p1, p2, p3] = [await fakePhoto(a.id, 'One', '1.jpg'), await fakePhoto(a.id, 'One', '2.jpg'), await fakePhoto(a.id, 'One', '3.jpg')];
  const other = await fakePhoto(b.id, 'One', 'x.jpg');

  assert.equal(await repo.setFavourite('user_a', a.id, p1.id, true), true);
  assert.equal(await repo.setFavourite('user_a', a.id, p1.id, true), true, 'adding twice is harmless');
  assert.equal(await repo.setFavourite('user_a', a.id, other.id, true), false, 'photo from another album is refused');
  assert.deepEqual(await repo.listFavourites('user_a', a.id), [p1.id]);
  assert.deepEqual(await repo.listFavourites('user_b', a.id), [], 'each person has their own favourites');
  assert.deepEqual(await repo.listFavourites('user_a', b.id), []);

  const ids = await repo.addFavourites('user_a', a.id, [p2.id, p3.id, p1.id, other.id, 'nope']);
  assert.deepEqual(new Set(ids), new Set([p1.id, p2.id, p3.id]), 'import adds only this album’s photos');

  assert.equal(await repo.setFavourite('user_a', a.id, p2.id, false), true);
  assert.equal(await repo.setFavourite('user_a', a.id, p2.id, false), true, 'removing twice is harmless');
  assert.deepEqual(new Set(await repo.listFavourites('user_a', a.id)), new Set([p1.id, p3.id]));

  await repo.deletePhoto(p3.id);
  assert.deepEqual(await repo.listFavourites('user_a', a.id), [p1.id], 'deleted photos drop out');
});

test('download window: new albums get today + 90 days; admin can change it; links stop after it (admins excepted)', { skip: skipWithoutDb }, async () => {
  const { defaultDownloadsUntil, addDays, today } = await import('../lib/gallery/policy.ts');
  const storage = createLocalStorage();
  const album = await repo.createAlbum({ title: 'Window', date: '2026-12-08', category: 'Wedding', sets: ['One'] });
  assert.equal(album.downloadsUntil, defaultDownloadsUntil());
  await fakePhoto(album.id, 'One', '1.jpg');

  const yesterday = addDays(today(), -1);
  assert.equal((await repo.setDownloadsUntil(album.id, yesterday)).downloadsUntil, yesterday);
  await assert.rejects(repo.setDownloadsUntil(album.id, '2027-02-30'), /Invalid date/);

  const data = (await repo.getAlbumWithPhotos('window'))!;
  assert.equal(data.album.downloadsUntil, yesterday);
  const client = await buildGalleryView(storage, data.album, data.photos, { kind: 'client' });
  assert.equal(client.downloadsEnded, true);
  assert.equal(client.downloads, 'none');
  assert.deepEqual(Object.keys(client.photos[0].download).filter((k) => k === 'web' || k === 'original'), [], 'no download links after the date');
  assert.ok(client.photos[0].sm.url && client.photos[0].lg.url, 'viewing still works');
  const admin = await buildGalleryView(storage, data.album, data.photos, { kind: 'admin' });
  assert.equal(admin.downloads, 'full');
  assert.ok(admin.photos[0].download.web && admin.photos[0].download.original, 'admins can always download');

  await repo.setDownloadsUntil(album.id, today());
  const reopened = (await repo.getAlbumWithPhotos('window'))!;
  const again = await buildGalleryView(storage, reopened.album, reopened.photos, { kind: 'client' });
  assert.equal(again.downloads, 'full', 'the last day still counts');
});

test('download window migration: existing albums get created + 90 days', { skip: skipWithoutDb }, async () => {
  // Re-run the backfill on a row as if it existed before the column did.
  const { db } = await import('../lib/db.ts');
  const album = await repo.createAlbum({ title: 'Old album', date: '2026-01-01', category: 'Wedding', sets: [] });
  await db().$executeRaw`UPDATE "Album" SET "createdAt" = '2026-01-10 13:30:00' WHERE "id" = ${album.id}`;
  await db().$executeRaw`UPDATE "Album" SET "downloadsUntil" = ((("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Australia/Melbourne')::date + 90) WHERE "id" = ${album.id}`;
  // 13:30 UTC on 10 Jan is 00:30 on 11 Jan in Melbourne; + 90 days = 11 April.
  assert.equal((await repo.getAlbumBySlug('old-album'))?.downloadsUntil, '2026-04-11');
});

test('guest link: off by default, one per album, token derived not stored, off/on keeps it, reset kills the old link', { skip: skipWithoutDb }, async () => {
  const { db } = await import('../lib/db.ts');
  const { guestToken } = await import('../lib/gallery/guest.ts');
  const a = await repo.createAlbum({ title: 'Guests', date: '2026-12-09', category: 'Wedding', sets: ['Ceremony', 'Portraits', 'Reception'] });
  const other = await repo.createAlbum({ title: 'Guests other', date: '2026-12-09', category: 'Wedding', sets: [] });
  assert.equal(await repo.getGuestLink(a.id), null, 'no guest link until the client turns it on');

  const first = await repo.saveGuestLink(a.id, { enabled: true });
  const { token, issuedAt, ...rest } = first;
  assert.deepEqual(rest, { enabled: true, permission: 'view', sets: [], version: 1 }, 'defaults: version 1, view only, all sets');
  assert.equal(token, guestToken(a.id, 1));
  assert.ok(issuedAt);
  const row = await db().guestLink.findUnique({ where: { albumId: a.id } });
  assert.ok(!JSON.stringify(row).includes(token!), 'the token itself is not stored');
  assert.equal((await repo.getGuestLink(a.id))?.token, token, 'the same link can be shown again any time');

  assert.ok(await repo.findGuestLink(a.id, token), 'link works');
  assert.equal(await repo.findGuestLink(other.id, token), null, 'only for its own album');
  assert.equal(await repo.findGuestLink(a.id, 'x'.repeat(32)), null, 'wrong token');
  assert.equal(await repo.findGuestLink(a.id, guestToken(other.id, 1)), null, 'another album’s token');

  const changed = await repo.saveGuestLink(a.id, { permission: 'web', sets: ['Reception', 'Nope', 'Ceremony'] });
  assert.equal(changed.token, token, 'changing settings keeps the same link');
  assert.equal(changed.permission, 'web');
  assert.deepEqual(changed.sets, ['Ceremony', 'Reception'], 'unknown sets dropped, album order');
  assert.equal(await db().guestLink.count({ where: { albumId: a.id } }), 1, 'one link per album');

  await repo.saveGuestLink(a.id, { enabled: false });
  assert.equal(await repo.findGuestLink(a.id, token), null, 'switched off: link stops working');
  assert.equal((await repo.getGuestLink(a.id))?.token, token, 'switched off: still the same link');
  await repo.saveGuestLink(a.id, { enabled: true });
  assert.ok(await repo.findGuestLink(a.id, token), 'switched back on: same link works again');

  const reset = await repo.resetGuestLink(a.id);
  assert.equal(reset.version, 2);
  assert.notEqual(reset.token, token, 'reset changes the token');
  assert.equal(await repo.findGuestLink(a.id, token), null, 'old link stops working after reset');
  const now = await repo.findGuestLink(a.id, reset.token);
  assert.equal(now?.permission, 'web', 'reset keeps the settings');
  assert.notEqual(now?.issuedAt, first.issuedAt);
  await repo.saveGuestLink(a.id, { enabled: false });
  assert.equal((await repo.resetGuestLink(a.id)).enabled, true, 'reset turns the link on');
});

test('guest view: only allowed sets are signed; sizes follow the permission and the window', { skip: skipWithoutDb }, async () => {
  const { addDays, today } = await import('../lib/gallery/policy.ts');
  const storage = createLocalStorage();
  const a = await repo.createAlbum({ title: 'Guest view', date: '2026-12-09', category: 'Wedding', sets: ['Ceremony', 'Reception'] });
  const c1 = await fakePhoto(a.id, 'Ceremony', 'c1.jpg');
  const r1 = await fakePhoto(a.id, 'Reception', 'r1.jpg');
  const data = (await repo.getAlbumWithPhotos('guest-view'))!;

  const viewOnly = await buildGalleryView(storage, data.album, data.photos, { kind: 'guest', permission: 'view', sets: ['Reception'] });
  assert.deepEqual(viewOnly.photos.map((p) => p.id), [r1.id], 'only the Reception photo');
  assert.deepEqual(viewOnly.sets, ['Reception']);
  assert.equal(viewOnly.cover?.id, r1.id, 'cover comes from what the guest may see');
  assert.equal(viewOnly.downloads, 'none');
  assert.equal(viewOnly.photos[0].download.web, undefined);
  assert.ok(!JSON.stringify(viewOnly).includes(c1.id), 'nothing about hidden photos is sent');

  const web = await buildGalleryView(storage, data.album, data.photos, { kind: 'guest', permission: 'web', sets: [] });
  assert.equal(web.photos.length, 2, 'empty set list = all sets');
  assert.ok(web.photos[0].download.web);
  assert.equal(web.photos[0].download.original, undefined, 'web size only');

  const full = await buildGalleryView(storage, data.album, data.photos, { kind: 'guest', permission: 'full', sets: [] });
  assert.ok(full.photos[0].download.web && full.photos[0].download.original);

  await repo.setDownloadsUntil(a.id, addDays(today(), -1));
  const ended = (await repo.getAlbumWithPhotos('guest-view'))!;
  const late = await buildGalleryView(storage, ended.album, ended.photos, { kind: 'guest', permission: 'full', sets: [] });
  assert.equal(late.downloads, 'none', 'guest downloads end with the window');
  assert.equal(late.photos[0].download.original, undefined);
  assert.ok(late.photos[0].lg.url, 'guests can still view');
});

test('removing a client replaces and switches off the guest link; adding one leaves it alone', { skip: skipWithoutDb }, async () => {
  const a = await repo.createAlbum({ title: 'Guest after removal', date: '2026-12-09', category: 'Wedding', sets: [] });
  await repo.setAlbumClients(a.id, ['wrong@example.com', 'right@example.com']);
  const made = await repo.saveGuestLink(a.id, { enabled: true, permission: 'full' });
  assert.ok(await repo.findGuestLink(a.id, made.token), 'link works before the removal');

  await repo.setAlbumClients(a.id, ['wrong@example.com', 'right@example.com', 'new@example.com']);
  assert.ok(await repo.findGuestLink(a.id, made.token), 'adding a client keeps the link');
  await repo.setAlbumClients(a.id, ['right@example.com', 'new@example.com']);
  assert.equal(await repo.findGuestLink(a.id, made.token), null, 'the removed client’s link stops working');
  const after = (await repo.getGuestLink(a.id))!;
  assert.equal(after.enabled, false, 'switched off');
  assert.equal(after.version, made.version + 1, 'new version');
  assert.equal(after.permission, 'full', 'settings kept');
  const back = await repo.saveGuestLink(a.id, { enabled: true });
  assert.notEqual(back.token, made.token, 'turning it back on gives the new link');
  assert.ok(await repo.findGuestLink(a.id, back.token));
  assert.equal(await repo.findGuestLink(a.id, made.token), null, 'the old link stays dead');

  const noLink = await repo.createAlbum({ title: 'No guest link', date: '2026-12-09', category: 'Wedding', sets: [] });
  await repo.setAlbumClients(noLink.id, ['a@example.com', 'b@example.com']);
  await repo.setAlbumClients(noLink.id, ['b@example.com']);
  assert.equal(await repo.getGuestLink(noLink.id), null, 'no guest link is created by a removal');
});

test('guest link is removed with its album', { skip: skipWithoutDb }, async () => {
  const { db } = await import('../lib/db.ts');
  const a = await repo.createAlbum({ title: 'Gone', date: '2026-12-09', category: 'Wedding', sets: [] });
  await repo.saveGuestLink(a.id, { enabled: true });
  await db().album.delete({ where: { id: a.id } });
  assert.equal(await db().guestLink.count({ where: { albumId: a.id } }), 0);
});

test('a client sees only their own albums, newest first, by any verified email', { skip: skipWithoutDb }, async () => {
  const older = await repo.createAlbum({ title: 'Client Older', date: '2026-10-01', category: 'Wedding', sets: [] });
  const newer = await repo.createAlbum({ title: 'Client Newer', date: '2026-11-01', category: 'Party', sets: [] });
  const other = await repo.createAlbum({ title: 'Someone Else', date: '2026-12-01', category: 'Party', sets: [] });
  await repo.setAlbumClients(older.id, ['pat@example.com']);
  await repo.setAlbumClients(newer.id, ['Pat.Work@Example.com']);
  await repo.setAlbumClients(other.id, ['sam@example.com']);
  const mine = await repo.listClientAlbums(['PAT@example.com', 'pat.work@example.com']);
  assert.deepEqual(mine.map((a) => a.slug), [newer.slug, older.slug]);
  assert.deepEqual(await repo.listClientAlbums([]), []);
  assert.deepEqual(await repo.listClientAlbums(['nobody@example.com']), []);
});
