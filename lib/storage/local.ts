// Local stand-in for Wasabi, used in development (STORAGE_DRIVER=local).
// Files live in .data/storage/. "Signed links" point at /api/dev-storage/<key> and carry an
// HMAC signature + expiry, so the upload and display code paths behave like the real thing.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { assertSafeKey, READ_EXPIRES_S, signingTime, type Storage } from './types.ts';

export const LOCAL_ROUTE = '/api/dev-storage/';

export function localRoot() {
  return path.resolve(process.env.DATA_DIR || '.data', 'storage');
}

function secret() {
  return process.env.LOCAL_STORAGE_SECRET || 'dev-only-local-storage-secret';
}

export type LocalOp = { op: 'get' | 'put'; key: string; exp: number; ct?: string; dl?: string };

function payload(o: LocalOp) {
  return [o.op, o.key, o.exp, o.ct ?? '', o.dl ?? ''].join('\n');
}

export function signLocal(o: LocalOp): string {
  return createHmac('sha256', secret()).update(payload(o)).digest('base64url');
}

/** Checks a signed local link. Returns an error message, or null if it is valid. */
export function verifyLocal(o: LocalOp, sig: string | null, now = Date.now()): string | null {
  try {
    assertSafeKey(o.key);
  } catch {
    return 'bad key';
  }
  if (!sig) return 'missing signature';
  const want = Buffer.from(signLocal(o));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return 'bad signature';
  if (!(o.exp * 1000 > now)) return 'expired';
  return null;
}

function url(o: LocalOp) {
  const q = new URLSearchParams({ op: o.op, exp: String(o.exp) });
  if (o.ct) q.set('ct', o.ct);
  if (o.dl) q.set('dl', o.dl);
  q.set('sig', signLocal(o));
  return `${LOCAL_ROUTE}${o.key.split('/').map(encodeURIComponent).join('/')}?${q}`;
}

export function filePath(key: string) {
  assertSafeKey(key);
  const root = localRoot();
  const p = path.resolve(root, key);
  if (!p.startsWith(root + path.sep)) throw new Error('Path escapes storage root');
  return p;
}

export async function writeLocal(key: string, body: Buffer, contentType: string) {
  const p = filePath(key);
  await mkdir(path.dirname(p), { recursive: true });
  const tmp = `${p}.${process.pid}.tmp`;
  await writeFile(tmp, body);
  await rename(tmp, p);
  await writeFile(`${p}.type`, contentType);
}

export async function readLocalType(key: string) {
  return readFile(`${filePath(key)}.type`, 'utf8').catch(() => 'application/octet-stream');
}

export function createLocalStorage(): Storage {
  return {
    driver: 'local',
    async signPut(key, contentType, opts = {}) {
      assertSafeKey(key);
      return url({ op: 'put', key, ct: contentType, exp: Math.floor(Date.now() / 1000) + (opts.expiresIn ?? 900) });
    },
    async signGet(key, opts = {}) {
      assertSafeKey(key);
      const exp = Math.floor(signingTime().getTime() / 1000) + (opts.expiresIn ?? READ_EXPIRES_S);
      return url({ op: 'get', key, exp, dl: opts.downloadName });
    },
    async get(key) {
      return readFile(filePath(key));
    },
    async put(key, body, contentType) {
      await writeLocal(key, body, contentType);
    },
    async delete(key) {
      const p = filePath(key);
      await rm(p, { force: true });
      await rm(`${p}.type`, { force: true });
    },
    async head(key) {
      try {
        const s = await stat(filePath(key));
        return { size: s.size, contentType: await readLocalType(key) };
      } catch {
        return null;
      }
    },
  };
}
