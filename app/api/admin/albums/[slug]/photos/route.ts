// GET /api/admin/albums/<slug>/photos  the album's photos with thumbnails, for managing them on the upload page
import { requireAdmin } from '@/lib/admin';
import { getAlbumWithPhotos } from '@/lib/gallery/repo';
import { getStorage } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const data = await getAlbumWithPhotos((await ctx.params).slug);
  if (!data) return Response.json({ error: 'Album not found.' }, { status: 404 });
  const storage = getStorage();
  const photos = await Promise.all(
    data.photos.map(async (p) => ({
      id: p.id,
      set: p.set,
      name: p.filename,
      w: p.width,
      h: p.height,
      mb: Math.round((p.original.bytes / 1048576) * 10) / 10,
      thumb: await storage.signGet(p.variants.sm.key),
    })),
  );
  return Response.json({ coverPhotoId: data.album.coverPhotoId ?? null, sets: data.album.sets, photos });
}
