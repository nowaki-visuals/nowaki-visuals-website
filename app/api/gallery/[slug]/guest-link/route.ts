// GET   /api/gallery/<slug>/guest-link  the album's guest link settings { link } (null = never turned on)
// PATCH /api/gallery/<slug>/guest-link  change them: { enabled?, permission?: view|web|full, sets?: string[] (empty = all) }
//       → { link, token? }  (token only when the link is made for the first time)
// Only the album's clients and admins. The token is shown once; only its hash is stored.
import { requireAlbumManager } from '@/lib/access';
import { GUEST_PERMISSIONS, type GuestPermission } from '@/lib/gallery/policy';
import { getGuestLink, saveGuestLink, type GuestLinkChange } from '@/lib/gallery/repo';

export const dynamic = 'force-dynamic';

const noStore = { 'Cache-Control': 'private, no-store' };

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const m = await requireAlbumManager((await ctx.params).slug);
  if ('error' in m) return m.error;
  return Response.json({ link: await getGuestLink(m.albumId) }, { headers: noStore });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const m = await requireAlbumManager((await ctx.params).slug);
  if ('error' in m) return m.error;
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
  return Response.json(await saveGuestLink(m.albumId, change), { headers: noStore });
}
