// GET   /api/gallery/<slug>/guest-link  { link, ready }: the album's guest link (null = never turned on),
//       including its current token so it can be copied again; ready = false if GUEST_LINK_SECRET is missing.
// PATCH /api/gallery/<slug>/guest-link  change it: { enabled?, permission?: view|web|full, sets?: string[] (empty = all) }
//       → { link }. Creates it the first time.
// Only the album's clients and admins.
import { requireAlbumManager } from '@/lib/access';
import { guestLinksReady } from '@/lib/gallery/guest';
import { GUEST_PERMISSIONS, type GuestPermission } from '@/lib/gallery/policy';
import { getGuestLink, saveGuestLink, type GuestLinkChange } from '@/lib/gallery/repo';

export const dynamic = 'force-dynamic';

const noStore = { 'Cache-Control': 'private, no-store' };

/** GUEST_LINK_SECRET missing in production: no guest links can be made (see lib/gallery/guest.ts). */
function notReady() {
  return Response.json({ error: 'Guest links aren’t set up yet.' }, { status: 503 });
}

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const m = await requireAlbumManager((await ctx.params).slug);
  if ('error' in m) return m.error;
  return Response.json({ link: await getGuestLink(m.albumId), ready: guestLinksReady() }, { headers: noStore });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const m = await requireAlbumManager((await ctx.params).slug);
  if ('error' in m) return m.error;
  if (!guestLinksReady()) return notReady();
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const change: GuestLinkChange = {};
  if (b?.enabled !== undefined) {
    if (typeof b.enabled !== 'boolean') return Response.json({ error: 'enabled must be true or false.' }, { status: 400 });
    change.enabled = b.enabled;
  }
  if (b?.permission !== undefined) {
    if (!GUEST_PERMISSIONS.includes(b.permission as GuestPermission)) return Response.json({ error: 'Unknown permission.' }, { status: 400 });
    change.permission = b.permission as GuestPermission;
  }
  if (b?.sets !== undefined) {
    if (!Array.isArray(b.sets) || b.sets.some((s) => typeof s !== 'string')) return Response.json({ error: 'Send a list of set names.' }, { status: 400 });
    change.sets = b.sets as string[];
  }
  if (!Object.keys(change).length) return Response.json({ error: 'Nothing to change.' }, { status: 400 });
  return Response.json({ link: await saveGuestLink(m.albumId, change) }, { headers: noStore });
}
