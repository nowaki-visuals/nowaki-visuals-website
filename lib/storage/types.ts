/**
 * Where photos live. Two implementations:
 *   - s3.ts     Wasabi (or any S3-compatible service) in production
 *   - local.ts  a folder on disk, for development before the Wasabi account exists
 * The bucket is private: browsers only ever get short-lived signed links.
 */
export interface Storage {
  readonly driver: 'local' | 's3';
  /** Signed link the browser can PUT one file to. The PUT must send the same Content-Type. */
  signPut(key: string, contentType: string, opts?: { expiresIn?: number }): Promise<string>;
  /** Signed link to read a file. `downloadName` makes the browser save it instead of opening it. */
  signGet(key: string, opts?: { expiresIn?: number; downloadName?: string }): Promise<string>;
  get(key: string): Promise<Buffer>;
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** Remove a file. Removing a file that doesn't exist is not an error. */
  delete(key: string): Promise<void>;
  /** Size and type of a stored file, or null if it doesn't exist. */
  head(key: string): Promise<{ size: number; contentType?: string } | null>;
}

/**
 * Signed links are generated from a time rounded down to the hour and stay valid for 2 hours.
 * So every page view within the same hour gets the *same* URL for a photo, and the browser can
 * reuse its cached copy instead of downloading the photo again.
 */
export const SIGN_WINDOW_S = 3600;
export const READ_EXPIRES_S = 2 * SIGN_WINDOW_S;

export function signingTime(now = Date.now()) {
  return new Date(Math.floor(now / (SIGN_WINDOW_S * 1000)) * SIGN_WINDOW_S * 1000);
}

/** Keys are plain relative paths like albums/<id>/sm/<photo>.webp. Anything else is refused. */
export function assertSafeKey(key: string) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]{0,500}$/.test(key) || key.split('/').some((p) => p === '..' || p === '.' || p === '')) {
    throw new Error(`Unsafe storage key: ${key}`);
  }
}

/** Content-Disposition value that is safe for any filename (ASCII fallback + UTF-8 form). */
export function attachment(name: string) {
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
