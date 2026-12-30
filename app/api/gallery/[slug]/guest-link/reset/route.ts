// POST /api/gallery/<slug>/guest-link/reset  a new guest link (turned on); the old one stops working at once.
// → { link, token }. Only the album's clients and admins.
import { requireAlbumManager } from '@/lib/access';
import { resetGuestLink } from '@/lib/gallery/repo';

export const dynamic = 'force-dynamic';

export async function POST(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const m = await requireAlbumManager((await ctx.params).slug);
  if ('error' in m) return m.error;
  return Response.json(await resetGuestLink(m.albumId), { headers: { 'Cache-Control': 'private, no-store' } });
}
