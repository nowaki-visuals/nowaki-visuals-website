// POST /api/admin/uploads/complete  { album: slug, photoId, contentType, name, set }
// Called after the browser finished uploading the original: resizes it with sharp,
// stores the variants and records the photo. Returns a thumbnail link for the upload page.
import { requireAdmin } from '@/lib/admin';
import { IngestError, ingestPhoto } from '@/lib/gallery/ingest';
import { getAlbumBySlug } from '@/lib/gallery/repo';
import { UnsupportedImageError } from '@/lib/images/process';
import { getStorage } from '@/lib/storage';

export const dynamic = 'force-dynamic';
export const maxDuration = 60; // a 46 MP JPEG takes ~1-3 s; leave headroom

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const album = typeof b?.album === 'string' ? await getAlbumBySlug(b.album) : null;
  if (!album) return Response.json({ error: 'Album not found.' }, { status: 404 });
  const photoId = typeof b?.photoId === 'string' && /^[a-f0-9]{16}$/.test(b.photoId) ? b.photoId : null;
  if (!photoId) return Response.json({ error: 'Bad photo id.' }, { status: 400 });

  const storage = getStorage();
  try {
    const photo = await ingestPhoto(storage, {
      album,
      photoId,
      contentType: String(b?.contentType ?? ''),
      filename: typeof b?.name === 'string' ? b.name.slice(0, 200) : `${photoId}.jpg`,
      set: typeof b?.set === 'string' ? b.set.slice(0, 40) : '',
    });
    return Response.json({
      photo: { id: photo.id, width: photo.width, height: photo.height, set: photo.set, thumb: await storage.signGet(photo.variants.sm.key) },
    });
  } catch (e) {
    if (e instanceof IngestError || e instanceof UnsupportedImageError) {
      return Response.json({ error: e.message }, { status: 400 });
    }
    console.error('upload complete failed', e);
    return Response.json({ error: 'Processing failed. Try again.' }, { status: 500 });
  }
}
