// PATCH /api/admin/albums/<slug>  { clients: string[] }  replace who can open the album
import { requireAdmin } from '@/lib/admin';
import { getAlbumBySlug, setAlbumClients } from '@/lib/gallery/repo';

export const dynamic = 'force-dynamic';

export async function PATCH(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const album = await getAlbumBySlug((await ctx.params).slug);
  if (!album) return Response.json({ error: 'Album not found.' }, { status: 404 });
  const b = (await req.json().catch(() => null)) as { clients?: unknown } | null;
  if (!Array.isArray(b?.clients)) return Response.json({ error: 'Send a list of client emails.' }, { status: 400 });
  return Response.json({ clients: await setAlbumClients(album.id, b.clients) });
}
