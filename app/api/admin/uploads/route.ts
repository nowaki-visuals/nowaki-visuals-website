// POST /api/admin/uploads  { album: slug, files: [{ name, type, size }] }
// Returns a signed upload link per file. The browser PUTs each file straight to storage
// (Vercel never handles the photo bytes), then calls /api/admin/uploads/complete.
import { requireAdmin } from '@/lib/admin';
import { MAX_UPLOAD_BYTES } from '@/lib/gallery/ingest';
import { getAlbumBySlug } from '@/lib/gallery/repo';
import { keys, newId } from '@/lib/gallery/types';
import { ACCEPTED_TYPES } from '@/lib/images/process';
import { getStorage } from '@/lib/storage';

export const dynamic = 'force-dynamic';

type FileIn = { name?: unknown; type?: unknown; size?: unknown };

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const b = (await req.json().catch(() => null)) as { album?: unknown; files?: FileIn[] } | null;
  const album = typeof b?.album === 'string' ? await getAlbumBySlug(b.album) : null;
  if (!album) return Response.json({ error: 'Album not found.' }, { status: 404 });
  if (!Array.isArray(b?.files) || b.files.length === 0 || b.files.length > 50) {
    return Response.json({ error: 'Send between 1 and 50 files at a time.' }, { status: 400 });
  }

  const storage = getStorage();
  const uploads = await Promise.all(
    b.files.map(async (f) => {
      const name = typeof f.name === 'string' ? f.name.slice(0, 200) : 'photo';
      const type = typeof f.type === 'string' ? f.type : '';
      const size = typeof f.size === 'number' ? f.size : 0;
      const ext = ACCEPTED_TYPES[type];
      if (!ext) return { name, error: 'Not a JPEG, PNG, WebP or TIFF image.' };
      if (size > MAX_UPLOAD_BYTES) return { name, error: 'Larger than 100 MB.' };
      const photoId = newId();
      return {
        name,
        photoId,
        contentType: type,
        url: await storage.signPut(keys.original(album.id, photoId, ext), type),
      };
    }),
  );
  return Response.json({ uploads });
}
