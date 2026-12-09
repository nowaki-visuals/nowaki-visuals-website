// Photo processing with sharp: turns one uploaded original into the web versions the gallery uses.
//
// For every photo:
//   - auto-orient from the camera's EXIF rotation, then drop the rotation tag
//   - convert to sRGB so colours look the same in every browser
//   - strip all other metadata (GPS location, camera serial, software): client privacy
//   - never upscale: small originals stay small
//   - write four versions:
//       sm  640px wide,  WebP  gallery grid on phones
//       md  1280px wide, WebP  gallery grid on laptops / high-density screens
//       lg  2400px long edge, WebP  full-screen viewer
//       dl  2400px long edge, JPEG  "web size" download (JPEG opens everywhere)
//   - make a ~20px blurred preview, inlined as a data: URL, shown while images load
// The original itself is stored untouched for the full-resolution download.
import sharp from 'sharp';

export type VariantName = 'sm' | 'md' | 'lg' | 'dl';

export type VariantSpec = {
  name: VariantName;
  /** Resize so the image fits inside this box (keeps aspect ratio). */
  box: { width: number; height?: number };
  format: 'webp' | 'jpeg';
  quality: number;
};

export const VARIANTS: VariantSpec[] = [
  { name: 'sm', box: { width: 640 }, format: 'webp', quality: 78 },
  { name: 'md', box: { width: 1280 }, format: 'webp', quality: 80 },
  { name: 'lg', box: { width: 2400, height: 2400 }, format: 'webp', quality: 82 },
  { name: 'dl', box: { width: 2400, height: 2400 }, format: 'jpeg', quality: 85 },
];

/** Formats sharp's prebuilt binaries can read. (HEIC from iPhones is not included: export as JPEG.) */
export const ACCEPTED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/tiff': 'tif',
};
const ACCEPTED_FORMATS = new Set(['jpeg', 'png', 'webp', 'tiff']);

/** Refuse decompression bombs: 100 megapixels is well above any current camera (Nikon D850: 46 MP). */
const MAX_PIXELS = 100_000_000;

export type ProcessedVariant = {
  name: VariantName;
  width: number;
  height: number;
  bytes: number;
  contentType: string;
  ext: string;
  data: Buffer;
};

export type ProcessedImage = {
  /** Displayed (orientation-corrected) size of the original. */
  width: number;
  height: number;
  format: string;
  /** Tiny blurred WebP as a data: URL. */
  blur: string;
  variants: ProcessedVariant[];
};

export class UnsupportedImageError extends Error {}

export async function processImage(input: Buffer): Promise<ProcessedImage> {
  let meta;
  try {
    meta = await sharp(input, { limitInputPixels: MAX_PIXELS }).metadata();
  } catch {
    throw new UnsupportedImageError('This file isn’t a photo we can read. Export it as JPEG and try again.');
  }
  if (!meta.format || !ACCEPTED_FORMATS.has(meta.format)) {
    throw new UnsupportedImageError(`${(meta.format ?? 'This').toUpperCase()} files aren’t supported. Export as JPEG, PNG, WebP or TIFF.`);
  }

  // One decoded, oriented, colour-managed source; each variant is a clone of it.
  const base = sharp(input, { limitInputPixels: MAX_PIXELS, autoOrient: true }).withIccProfile('srgb');

  const variants = await Promise.all(
    VARIANTS.map(async (v) => {
      let img = base.clone().resize({ ...v.box, fit: 'inside', withoutEnlargement: true });
      img = v.format === 'webp' ? img.webp({ quality: v.quality, effort: 4 }) : img.jpeg({ quality: v.quality, mozjpeg: true, progressive: true });
      const { data, info } = await img.toBuffer({ resolveWithObject: true });
      return {
        name: v.name,
        width: info.width,
        height: info.height,
        bytes: info.size,
        contentType: v.format === 'webp' ? 'image/webp' : 'image/jpeg',
        ext: v.format === 'webp' ? 'webp' : 'jpg',
        data,
      };
    }),
  );

  // No ICC profile on the blur: it would be bigger than the image itself.
  const blurBuf = await sharp(input, { limitInputPixels: MAX_PIXELS, autoOrient: true })
    .resize({ width: 20, height: 20, fit: 'inside' })
    .webp({ quality: 40 })
    .toBuffer();

  return {
    width: meta.autoOrient?.width ?? meta.width!,
    height: meta.autoOrient?.height ?? meta.height!,
    format: meta.format,
    blur: `data:image/webp;base64,${blurBuf.toString('base64')}`,
    variants,
  };
}
