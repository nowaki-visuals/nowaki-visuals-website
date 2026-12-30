// PATCH  /api/admin/photos/<id>  { cover: true } or { set: "Portraits" }
// DELETE /api/admin/photos/<id>  remove the photo from its album and delete its files from storage
import { requireAdmin } from '@/lib/admin';
import { deletePhoto, movePhoto, setCover } from '@/lib/gallery/repo';
import { getStorage } from '@/lib/storage';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const id = (await ctx.params).id;
  const b = (await req.json().catch(() => null)) as { cover?: unknown; set?: unknown } | null;
  try {
    if (b?.cover === true) {
      const album = await setCover(id);
      return Response.json({ coverPhotoId: album.coverPhotoId });
    }
    if (typeof b?.set === 'string') {
      const photo = await movePhoto(id, b.set);
      return Response.json({ set: photo.set });
    }
  } catch (e) {
    const msg = (e as Error).message;
    return Response.json({ error: msg === 'Photo not found' ? 'That photo no longer exists.' : msg }, { status: msg === 'Photo not found' ? 404 : 400 });
  }
  return Response.json({ error: 'Nothing to change.' }, { status: 400 });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;
  // Record first, files second: if a file delete fails, the gallery is still correct and
  // only an unused file is left behind (logged), never a photo pointing at missing files.
  const photo = await deletePhoto((await ctx.params).id);
  if (!photo) return Response.json({ error: 'That photo no longer exists.' }, { status: 404 });
  const storage = getStorage();
  const keys = [photo.original.key, ...Object.values(photo.variants).map((v) => v.key)];
  const failed = (await Promise.allSettled(keys.map((k) => storage.delete(k)))).filter((r) => r.status === 'rejected');
  if (failed.length) console.error(`photo ${photo.id}: ${failed.length} file(s) not deleted`, failed);
  return Response.json({ deleted: photo.id });
}
