// Who may download what from a gallery, and until when. Pure functions (no database, no Clerk),
// so the rules can be unit-tested. Pages and APIs work out the Access, then ask these.

/** Private online gallery: 90-day download access (package terms, see lib/packages.ts). */
export const ACCESS_DAYS = 90;

/** Dates in the download window are Melbourne dates: "until 30 March" means until the end of that day there. */
export const TIME_ZONE = 'Australia/Melbourne';

const ymdFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

/** Today's date in Melbourne, YYYY-MM-DD. */
export function today(now = new Date()): string {
  return ymdFormat.format(now);
}

export function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A real calendar date written YYYY-MM-DD (rejects 2027-02-30 and the like). */
export function isDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Download window for a new album: today + 90 days. */
export function defaultDownloadsUntil(now = new Date()): string {
  return addDays(today(now), ACCESS_DAYS);
}

/** Downloads are open up to and including the `until` day (Melbourne time). */
export function downloadsOpen(until: string, now = new Date()): boolean {
  return today(now) <= until;
}

/** What a guest link allows. Full resolution includes web size. */
export type GuestPermission = 'view' | 'web' | 'full';
export const GUEST_PERMISSIONS: GuestPermission[] = ['view', 'web', 'full'];

/** Who is looking at a gallery. */
export type Access =
  | { kind: 'admin' }
  | { kind: 'client' }
  /** `sets`: the sets the guest may see; empty = all sets. */
  | { kind: 'guest'; permission: GuestPermission; sets: string[] };

/** none = view only; web = web-size downloads; full = web size and the original files. */
export type DownloadLevel = 'none' | 'web' | 'full';

/** Admins can always download. Clients and guests only while the window is open; guests only as far as their link allows. */
export function downloadLevel(access: Access, until: string, now = new Date()): DownloadLevel {
  if (access.kind === 'admin') return 'full';
  if (!downloadsOpen(until, now)) return 'none';
  if (access.kind === 'client') return 'full';
  return access.permission === 'view' ? 'none' : access.permission;
}

/** The sets this viewer may see (guests may be limited to some), in album order. */
export function visibleSets(access: Access, albumSets: string[]): string[] {
  if (access.kind !== 'guest' || access.sets.length === 0) return albumSets;
  return albumSets.filter((s) => access.sets.includes(s));
}

export function canSeePhoto(access: Access, photo: { set: string }): boolean {
  return access.kind !== 'guest' || access.sets.length === 0 || access.sets.includes(photo.set);
}

/**
 * Where someone lands after signing in (/account): admins go to their album list, a client with
 * exactly one gallery goes straight to it. Returns null when they should see the list page instead
 * (no galleries yet, or more than one).
 */
export function afterSignIn(admin: boolean, albumSlugs: string[]): string | null {
  if (admin) return '/admin';
  if (albumSlugs.length === 1) return `/gallery/${albumSlugs[0]}`;
  return null;
}
