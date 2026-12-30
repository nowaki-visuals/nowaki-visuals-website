// PUT    /api/gallery/<slug>/favourites/<photoId>  add a favourite
// DELETE /api/gallery/<slug>/favourites/<photoId>  remove it
// Both can be repeated safely. Signed-in people who can open the album only.
import { canOpenAlbum, getViewer } from '@/lib/access';
import { getAlbumBySlug, setFavourite } from '@/lib/gallery/repo';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ slug: string; photoId: string }> };

async function save(ctx: Ctx, favourite: boolean) {
  const { slug, photoId } = await ctx.params;
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: 'Please sign in.' }, { status: 401 });
  const album = await getAlbumBySlug(slug);
  if (!album || !(await canOpenAlbum(viewer, album.id))) return Response.json({ error: 'Album not found.' }, { status: 404 });
  if (!(await setFavourite(viewer.userId, album.id, photoId, favourite))) return Response.json({ error: 'Photo not found.' }, { status: 404 });
  return Response.json({ photoId, favourite }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export const PUT = (_req: Request, ctx: Ctx) => save(ctx, true);
export const DELETE = (_req: Request, ctx: Ctx) => save(ctx, false);
