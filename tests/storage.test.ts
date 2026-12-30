import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const dir = await mkdtemp(path.join(os.tmpdir(), 'nowaki-storage-'));
process.env.DATA_DIR = dir;
process.env.LOCAL_STORAGE_SECRET = 'test-secret';

const { assertSafeKey, attachment, signingTime } = await import('../lib/storage/types.ts');
const { createLocalStorage, verifyLocal, filePath } = await import('../lib/storage/local.ts');
const { createS3Storage } = await import('../lib/storage/s3.ts');

test.after(() => rm(dir, { recursive: true, force: true }));

function parse(url: string) {
  const u = new URL(url, 'http://x');
  const key = u.pathname.replace('/api/dev-storage/', '').split('/').map(decodeURIComponent).join('/');
  const q = u.searchParams;
  return {
    op: { op: q.get('op') as 'get' | 'put', key, exp: Number(q.get('exp')), ct: q.get('ct') ?? undefined, dl: q.get('dl') ?? undefined },
    sig: q.get('sig'),
  };
}

test('storage keys: plain relative paths only', () => {
  assertSafeKey('albums/abc/sm/123.webp');
  for (const bad of ['../etc/passwd', 'albums/../../x', '/abs', 'a//b', 'a/./b', 'with space', 'albums/x/', '']) {
    assert.throws(() => assertSafeKey(bad), bad);
  }
  assert.throws(() => filePath('albums/../../outside'));
});

test('download filenames are safe in the Content-Disposition header', () => {
  assert.equal(attachment('MJ_001.jpg'), `attachment; filename="MJ_001.jpg"; filename*=UTF-8''MJ_001.jpg`);
  const h = attachment('Mia "&" Jonah’s.jpg');
  assert.ok(!h.includes('"&"'));
  assert.match(h, /filename\*=UTF-8''Mia%20%22%26%22%20Jonah%E2%80%99s\.jpg/);
});

test('signed read links are stable within the hour (so browsers can cache photos)', () => {
  const t = Date.UTC(2026, 11, 10, 9, 0, 0);
  assert.equal(signingTime(t + 5 * 60e3).getTime(), signingTime(t + 55 * 60e3).getTime());
  assert.notEqual(signingTime(t + 55 * 60e3).getTime(), signingTime(t + 65 * 60e3).getTime());
});

test('local storage: put, head, get round trip', async () => {
  const s = createLocalStorage();
  await s.put('albums/a1/sm/p1.webp', Buffer.from('hello'), 'image/webp');
  assert.deepEqual(await s.head('albums/a1/sm/p1.webp'), { size: 5, contentType: 'image/webp' });
  assert.equal((await s.get('albums/a1/sm/p1.webp')).toString(), 'hello');
  assert.equal(await s.head('albums/a1/sm/missing.webp'), null);
});

test('local signed links: valid, tampered, expired, wrong operation', async () => {
  const s = createLocalStorage();
  const get = parse(await s.signGet('albums/a1/sm/p1.webp', { downloadName: 'MJ_001-web.jpg' }));
  assert.equal(verifyLocal(get.op, get.sig), null);
  assert.equal(verifyLocal({ ...get.op, key: 'albums/a2/sm/p1.webp' }, get.sig), 'bad signature');
  assert.equal(verifyLocal({ ...get.op, dl: 'other.jpg' }, get.sig), 'bad signature');
  assert.equal(verifyLocal({ ...get.op, op: 'put' }, get.sig), 'bad signature');
  assert.equal(verifyLocal(get.op, null), 'missing signature');
  assert.equal(verifyLocal(get.op, get.sig, (get.op.exp + 1) * 1000), 'expired');

  const put = parse(await s.signPut('albums/a1/original/p1.jpg', 'image/jpeg'));
  assert.equal(verifyLocal(put.op, put.sig), null);
  assert.equal(verifyLocal({ ...put.op, ct: 'text/html' }, put.sig), 'bad signature');
});

test('Wasabi links: signed for the right bucket, no SDK checksum parameters', async () => {
  Object.assign(process.env, {
    S3_BUCKET: 'nowaki-test',
    S3_REGION: 'ap-southeast-2',
    S3_ENDPOINT: 'https://s3.ap-southeast-2.wasabisys.com',
    S3_ACCESS_KEY_ID: 'AKIDEXAMPLE',
    S3_SECRET_ACCESS_KEY: 'not-a-real-secret',
  });
  const s = createS3Storage();
  const put = new URL(await s.signPut('albums/a1/original/p1.jpg', 'image/jpeg'));
  assert.match(put.host, /wasabisys\.com$/);
  assert.match(put.pathname + put.host, /nowaki-test/);
  assert.equal(put.searchParams.get('X-Amz-Expires'), '900');
  assert.ok(put.searchParams.get('X-Amz-SignedHeaders')?.includes('host'));
  assert.ok(![...put.searchParams.keys()].some((k) => /checksum/i.test(k)), put.search);

  const a = await s.signGet('albums/a1/lg/p1.webp');
  const b = await s.signGet('albums/a1/lg/p1.webp');
  assert.equal(a, b, 'same photo, same hour → same URL');
  const dl = new URL(await s.signGet('albums/a1/original/p1.jpg', { downloadName: 'MJ_001.jpg' }));
  assert.match(dl.searchParams.get('response-content-disposition') ?? '', /attachment; filename="MJ_001.jpg"/);
});
