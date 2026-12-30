// Guest link tokens. A token is 192 random bits, written as 32 URL-safe characters. Only its
// SHA-256 hash is stored, so the database alone can't be used to open a gallery.
import { createHash, randomBytes } from 'node:crypto';

export function newGuestToken(): string {
  return randomBytes(24).toString('base64url');
}

/** Anything that isn't shaped like a token is refused before it reaches the database. */
export function isGuestToken(t: unknown): t is string {
  return typeof t === 'string' && /^[A-Za-z0-9_-]{32}$/.test(t);
}

export function hashGuestToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
