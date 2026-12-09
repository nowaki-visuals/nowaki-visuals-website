import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { processImage, UnsupportedImageError } from '../lib/images/process.ts';

/** A JPEG of the given stored size, optionally with EXIF (orientation, GPS, camera serial). */
async function jpeg(width: number, height: number, exif?: Record<string, Record<string, string>>, orientation?: number) {
  let img = sharp({ create: { width, height, channels: 3, background: { r: 180, g: 120, b: 90 } } }).jpeg({ quality: 90 });
  if (orientation) img = img.withMetadata({ orientation });
  if (exif) img = img.withExifMerge(exif);
  return img.toBuffer();
}

const byName = (p: Awaited<ReturnType<typeof processImage>>) => Object.fromEntries(p.variants.map((v) => [v.name, v]));

test('landscape photo: four variants at the right sizes and formats', async () => {
  const out = await processImage(await jpeg(6000, 4000));
  const v = byName(out);
  assert.equal(out.width, 6000);
  assert.equal(out.height, 4000);
  assert.deepEqual([v.sm.width, v.sm.height, v.sm.contentType], [640, 427, 'image/webp']);
  assert.deepEqual([v.md.width, v.md.height], [1280, 853]);
  assert.deepEqual([v.lg.width, v.lg.height, v.lg.contentType], [2400, 1600, 'image/webp']);
  assert.deepEqual([v.dl.width, v.dl.height, v.dl.contentType], [2400, 1600, 'image/jpeg']);
  for (const x of out.variants) assert.equal((await sharp(x.data).metadata()).width, x.width);
});

test('portrait photo: long edge capped at 2400 for viewer and download', async () => {
  const v = byName(await processImage(await jpeg(4000, 6000)));
  assert.equal(v.sm.width, 640);
  assert.deepEqual([v.lg.width, v.lg.height], [1600, 2400]);
  assert.deepEqual([v.dl.width, v.dl.height], [1600, 2400]);
});

test('small originals are never upscaled', async () => {
  const out = await processImage(await jpeg(500, 300));
  for (const x of out.variants) assert.deepEqual([x.width, x.height], [500, 300], x.name);
});

test('camera rotation is applied (phone photo stored sideways)', async () => {
  // Stored 6000x4000 with Orientation 6 = "rotate 90° clockwise to display": a portrait photo.
  const input = await jpeg(6000, 4000, undefined, 6);
  assert.equal((await sharp(input).metadata()).orientation, 6, 'test input should be tagged as rotated');
  const out = await processImage(input);
  assert.deepEqual([out.width, out.height], [4000, 6000]);
  const lg = byName(out).lg;
  assert.deepEqual([lg.width, lg.height], [1600, 2400]);
  assert.equal((await sharp(lg.data).metadata()).orientation, undefined);
});

test('private metadata (GPS, camera serial) is stripped from every variant', async () => {
  const input = await jpeg(3000, 2000, {
    IFD0: { Make: 'Nikon', Model: 'D850', Software: 'Lightroom' },
    IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '37/1 48/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '144/1 57/1 0/1' },
  });
  assert.ok((await sharp(input).metadata()).exif, 'test input should carry EXIF');
  const out = await processImage(input);
  for (const x of out.variants) {
    const m = await sharp(x.data).metadata();
    assert.equal(m.exif, undefined, `${x.name} still has EXIF`);
    assert.equal(m.xmp, undefined, `${x.name} still has XMP`);
    assert.equal(m.space, 'srgb');
  }
});

test('blur placeholder is a tiny inline WebP', async () => {
  const out = await processImage(await jpeg(6000, 4000));
  assert.match(out.blur, /^data:image\/webp;base64,/);
  assert.ok(out.blur.length < 600, `blur is ${out.blur.length} chars`);
  const m = await sharp(Buffer.from(out.blur.split(',')[1], 'base64')).metadata();
  assert.deepEqual([m.width, m.height], [20, 13]);
});

test('non-images and unsupported formats are rejected', async () => {
  await assert.rejects(processImage(Buffer.from('not an image')), UnsupportedImageError);
  const gif = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#000' } }).gif().toBuffer();
  await assert.rejects(processImage(gif), UnsupportedImageError);
});
