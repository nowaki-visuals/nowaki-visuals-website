// GET /api/gallery/<slug>/downloads  fresh signed download links for every photo in the album.
// "Download all" can run for longer than a signed link lives, so it asks for new links as it goes.
// Same access as the gallery page itself: the album's clients and admins.
import { canOpenAlbum, getViewer } from '@/lib/access';
import { getAlbumWithPhotos } from '@/lib/gallery/repo';
import { downloadLinks } from '@/lib/gallery/view';
import { getStorage, storageDriver } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  if (!storageDriver()) return new Response('Not found', { status: 404 });
  const data = await getAlbumWithPhotos((await ctx.params).slug);
  if (!data || !(await canOpenAlbum(await getViewer(), data.album.id))) return Response.json({ error: 'Album not found.' }, { status: 404 });
  const storage = getStorage();
  const entries = await Promise.all(data.photos.map(async (p) => [p.id, await downloadLinks(storage, p)] as const));
  return Response.json({ links: Object.fromEntries(entries) }, { headers: { 'Cache-Control': 'private, no-store' } });
}
