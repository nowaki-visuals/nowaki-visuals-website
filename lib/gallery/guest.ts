// Guest link tokens. A token is derived, not stored: HMAC-SHA256(GUEST_LINK_SECRET, "<albumId>:<version>"),
// first 192 bits, written as 32 URL-safe characters. So the client (or an admin) can copy the current
// link again at any time, "Reset link" bumps the version (the old link stops working at once), and
// the database alone can't be used to open a gallery.
//
// GUEST_LINK_SECRET: a long random string, set in Vercel. Changing it changes every guest link.
// Unset in development: a fixed dev-only value (like the local storage secret). Unset in
// production: guest links are switched off (no link can be made or opened) rather than guessable.
import { createHmac, timingSafeEqual } from 'node:crypto';

const DEV_SECRET = 'dev-only-guest-link-secret';

function secret(): string | null {
  const s = process.env.GUEST_LINK_SECRET;
  if (s) return s;
  return process.env.NODE_ENV === 'production' ? null : DEV_SECRET;
}

/** False when GUEST_LINK_SECRET is missing in production: guest links can't be made or opened. */
export function guestLinksReady(): boolean {
  return secret() !== null;
}

/** The album's current guest link token, or null if guest links aren't set up. */
export function guestToken(albumId: string, version: number): string | null {
  const s = secret();
  if (!s) return null;
  return createHmac('sha256', s).update(`${albumId}:${version}`).digest().subarray(0, 24).toString('base64url');
}

/** Anything that isn't shaped like a token is refused before any work is done. */
export function isGuestToken(t: unknown): t is string {
  return typeof t === 'string' && /^[A-Za-z0-9_-]{32}$/.test(t);
}

/** Constant-time check of a token against the album's current version. */
export function verifyGuestToken(albumId: string, version: number, token: unknown): boolean {
  if (!isGuestToken(token)) return false;
  const expected = guestToken(albumId, version);
  if (!expected) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
