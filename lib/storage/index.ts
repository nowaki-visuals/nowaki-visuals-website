import { createLocalStorage } from './local.ts';
import { createS3Storage } from './s3.ts';
import type { Storage } from './types.ts';

export type { Storage } from './types.ts';

/**
 * STORAGE_DRIVER=s3     Wasabi (needs the S3_* variables)
 * STORAGE_DRIVER=local  .data/storage on this machine (development only)
 * Unset: s3 if S3_BUCKET is set, otherwise local outside production. In production with nothing
 * configured, galleries and uploads are switched off rather than writing to a temporary disk.
 */
export function storageDriver(): 'local' | 's3' | null {
  const d = process.env.STORAGE_DRIVER;
  if (d === 'local' || d === 's3') return d;
  if (process.env.S3_BUCKET) return 's3';
  if (process.env.VERCEL) return null;
  return 'local';
}

let cached: Storage | null = null;

export function getStorage(): Storage {
  const d = storageDriver();
  if (!d) throw new Error('Photo storage is not configured.');
  if (!cached || cached.driver !== d) cached = d === 's3' ? createS3Storage() : createLocalStorage();
  return cached;
}
