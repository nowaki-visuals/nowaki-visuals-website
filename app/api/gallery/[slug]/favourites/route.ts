// GET  /api/gallery/<slug>/favourites                     this person's favourites in the album { ids }
// POST /api/gallery/<slug>/favourites { photoIds: [...] }  add many at once (moves favourites saved in a
//                                                          browser before they were stored here) → { ids }
// Signed-in people who can open the album only (its clients and admins). Guests have no favourites.
import { canOpenAlbum, getViewer } from '@/lib/access';
import { addFavourites, getAlbumBySlug, listFavourites } from '@/lib/gallery/repo';

export const dynamic = 'force-dynamic';

const noStore = { 'Cache-Control': 'private, no-store' };

async function allowed(slug: string) {
  const viewer = await getViewer();
  if (!viewer) return { error: Response.json({ error: 'Please sign in.' }, { status: 401 }) };
  const album = await getAlbumBySlug(slug);
  if (!album || !(await canOpenAlbum(viewer, album.id))) return { error: Response.json({ error: 'Album not found.' }, { status: 404 }) };
  return { userId: viewer.userId, albumId: album.id };
}

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const a = await allowed((await ctx.params).slug);
  if ('error' in a) return a.error;
  return Response.json({ ids: await listFavourites(a.userId, a.albumId) }, { headers: noStore });
}

export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const a = await allowed((await ctx.params).slug);
  if ('error' in a) return a.error;
  const b = (await req.json().catch(() => null)) as { photoIds?: unknown } | null;
  if (!Array.isArray(b?.photoIds) || b.photoIds.length > 5000) return Response.json({ error: 'Send a list of photo ids.' }, { status: 400 });
  return Response.json({ ids: await addFavourites(a.userId, a.albumId, b.photoIds as string[]) }, { headers: noStore });
}
