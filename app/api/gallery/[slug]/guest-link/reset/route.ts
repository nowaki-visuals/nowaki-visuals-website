// POST /api/gallery/<slug>/guest-link/reset  a new guest link (turned on, settings kept); the old one
// stops working at once. → { link }. Only the album's clients and admins.
import { requireAlbumManager } from '@/lib/access';
import { guestLinksReady } from '@/lib/gallery/guest';
import { resetGuestLink } from '@/lib/gallery/repo';

export const dynamic = 'force-dynamic';

export async function POST(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const m = await requireAlbumManager((await ctx.params).slug);
  if ('error' in m) return m.error;
  if (!guestLinksReady()) return Response.json({ error: 'Guest links aren’t set up yet.' }, { status: 503 });
  return Response.json({ link: await resetGuestLink(m.albumId) }, { headers: { 'Cache-Control': 'private, no-store' } });
}
