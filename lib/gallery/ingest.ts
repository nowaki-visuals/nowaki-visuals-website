// Turns an uploaded original (already in storage) into a gallery photo:
// read it back, resize with sharp, store the variants, record the photo.
// Used by POST /api/admin/uploads/complete and by scripts/seed-demo.ts.
import { ACCEPTED_TYPES, processImage, type VariantName } from '../images/process.ts';
import type { Storage } from '../storage/types.ts';
import { addPhoto } from './repo.ts';
import { keys, type Album, type Photo, type StoredVariant } from './types.ts';

/** Largest original accepted. A 46 MP JPEG straight out of a Nikon D850 is ~25-35 MB. */
export const MAX_UPLOAD_BYTES = 80 * 1024 * 1024;

export class IngestError extends Error {}

export async function ingestPhoto(
  storage: Storage,
  input: { album: Album; photoId: string; contentType: string; filename: string; set: string },
): Promise<Photo> {
  const { album, photoId, contentType, filename, set } = input;
  const ext = ACCEPTED_TYPES[contentType];
  if (!ext) throw new IngestError(`Unsupported file type: ${contentType}`);
  const originalKey = keys.original(album.id, photoId, ext);

  const head = await storage.head(originalKey);
  if (!head) throw new IngestError('The upload did not arrive. Try again.');
  if (head.size > MAX_UPLOAD_BYTES) throw new IngestError('File is larger than 80 MB.');

  const out = await processImage(await storage.get(originalKey));
  const variants = {} as Record<VariantName, StoredVariant>;
  await Promise.all(
    out.variants.map(async (v) => {
      const key = keys.variant(album.id, photoId, v.name, v.ext);
      await storage.put(key, v.data, v.contentType);
      variants[v.name] = { key, width: v.width, height: v.height, bytes: v.bytes, contentType: v.contentType };
    }),
  );

  return addPhoto({
    id: photoId,
    albumId: album.id,
    set: set || album.sets[0],
    filename,
    width: out.width,
    height: out.height,
    original: { key: originalKey, bytes: head.size, contentType },
    variants,
    blur: out.blur,
    createdAt: new Date().toISOString(),
  });
}
