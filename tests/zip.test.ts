import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { makeZip } from 'client-zip';
import { formatBytes, planEntries, safeFileName, splitParts, zipName, type PlanPhoto } from '../lib/gallery/zip-plan.ts';

const photo = (id: string, set: string, name: string, mb = 20): PlanPhoto => ({ id, set, name, webBytes: 1_000_000, originalBytes: mb * 1024 ** 2 });

test('whole album: one folder per set, original names and extensions', () => {
  const e = planEntries([photo('a', 'Ceremony', 'MJ_001.JPG'), photo('b', 'Reception', 'MJ_100.tif')], 'original', true);
  assert.deepEqual(e.map((x) => x.path), ['Ceremony/MJ_001.jpg', 'Reception/MJ_100.tif']);
  assert.equal(e[0].bytes, 20 * 1024 ** 2);
});

test('web size: JPEG names, web byte sizes, flat when not the whole album', () => {
  const e = planEntries([photo('a', 'Ceremony', 'MJ_001.png')], 'web', false);
  assert.deepEqual(e, [{ id: 'a', path: 'MJ_001.jpg', bytes: 1_000_000 }]);
});

test('duplicate names get numbered instead of overwriting each other', () => {
  const e = planEntries([photo('a', 'A', 'IMG_1.jpg'), photo('b', 'A', 'img_1.JPG'), photo('c', 'A', 'IMG_1.jpg')], 'original', false);
  assert.deepEqual(e.map((x) => x.path), ['IMG_1.jpg', 'img_1 (2).jpg', 'IMG_1 (3).jpg']);
});

test('unsafe characters are removed from folder and file names', () => {
  assert.equal(safeFileName('Getting ready: 9/11 "AM"'), 'Getting ready 9 11 AM');
  assert.equal(safeFileName('../..'), 'photos');
  const e = planEntries([photo('a', 'Vows / Rings', '../x.jpg')], 'original', true);
  assert.ok(!e[0].path.includes('..'), e[0].path);
  assert.equal(e[0].path.split('/').length, 2);
});

test('parts stay under the limit; an oversized file gets its own part', () => {
  const MB = 1024 ** 2;
  const entries = [400, 400, 300, 1200, 100].map((mb, i) => ({ id: String(i), path: `${i}.jpg`, bytes: mb * MB }));
  const parts = splitParts(entries, 1024 * MB);
  assert.deepEqual(parts.map((p) => p.map((e) => e.id)), [['0', '1'], ['2'], ['3'], ['4']]);
  assert.deepEqual(splitParts([], 100), []);
});

test('zip names', () => {
  assert.equal(zipName('Mia & Jonah’s Wedding', 'Mia & Jonah’s Wedding', 'original'), 'Mia & Jonah’s Wedding.zip');
  assert.equal(zipName('Mia & Jonah’s Wedding', 'Ceremony', 'web'), 'Mia & Jonah’s Wedding - Ceremony (web size).zip');
  assert.equal(zipName('Launch', 'Launch', 'original', { n: 2, of: 3 }), 'Launch - part 2 of 3.zip');
  assert.equal(formatBytes(840 * 1024 ** 2), '840 MB');
  assert.equal(formatBytes(15.2 * 1024 ** 3), '15.2 GB');
});

test('the zip the browser builds opens with a standard zip reader, files intact', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'nowaki-zip-'));
  try {
    const a = new Uint8Array(300_000).map((_, i) => i % 251);
    const b = new TextEncoder().encode('second photo');
    // Same shape as the gallery: streamed inputs without a known size.
    const stream = (u: Uint8Array) => new Response(u.slice().buffer as ArrayBuffer).body!;
    const zip = makeZip([
      { name: 'Ceremony/MJ_001.jpg', input: stream(a), lastModified: new Date() },
      { name: 'Reception/Mia & Jonah’s.jpg', input: stream(b), lastModified: new Date() },
    ]);
    const file = path.join(dir, 'out.zip');
    await writeFile(file, new Uint8Array(await new Response(zip).arrayBuffer()));
    const out = execFileSync('python3', ['-I', '-c', 'import sys,zipfile,hashlib,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(json.dumps({i.filename:[i.file_size,hashlib.sha1(z.read(i)).hexdigest()] for i in z.infolist()}))', file]).toString();
    const got = JSON.parse(out);
    const { createHash } = await import('node:crypto');
    const sha = (u: Uint8Array) => createHash('sha1').update(u).digest('hex');
    assert.deepEqual(got, { 'Ceremony/MJ_001.jpg': [a.length, sha(a)], 'Reception/Mia & Jonah’s.jpg': [b.length, sha(b)] });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
