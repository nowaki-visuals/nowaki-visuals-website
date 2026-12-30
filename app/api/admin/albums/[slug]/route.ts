// PATCH /api/admin/albums/<slug>  change an album. Send any of:
//   { clients: string[] }         replace who can open the album
//   { downloadsUntil: "YYYY-MM-DD" }  last day clients and guests can download (Melbourne date)
import { requireAdmin } from '@/lib/admin';
import { isDate } from '@/lib/gallery/policy';
import { getAlbumBySlug, setAlbumClients, setDownloadsUntil } from '@/lib/gallery/repo';

export const dynamic = 'force-dynamic';

export async function PATCH(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const album = await getAlbumBySlug((await ctx.params).slug);
  if (!album) return Response.json({ error: 'Album not found.' }, { status: 404 });
  const b = (await req.json().catch(() => null)) as { clients?: unknown; downloadsUntil?: unknown } | null;
  if (b?.clients === undefined && b?.downloadsUntil === undefined) return Response.json({ error: 'Nothing to change.' }, { status: 400 });
  if (b.clients !== undefined && !Array.isArray(b.clients)) return Response.json({ error: 'Send a list of client emails.' }, { status: 400 });
  if (b.downloadsUntil !== undefined && !isDate(b.downloadsUntil)) return Response.json({ error: 'Pick a valid date.' }, { status: 400 });
  const out: { clients?: string[]; downloadsUntil?: string } = {};
  if (Array.isArray(b.clients)) out.clients = await setAlbumClients(album.id, b.clients);
  if (isDate(b.downloadsUntil)) out.downloadsUntil = (await setDownloadsUntil(album.id, b.downloadsUntil)).downloadsUntil;
  return Response.json(out);
}
