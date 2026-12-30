// Creates a demo client gallery with generated placeholder "photos", run through the real pipeline
// (store original → sharp → variants → database). For local development and design review only.
//
//   STORAGE_DRIVER=local node --env-file-if-exists=.env.local scripts/seed-demo.ts
//   → open http://localhost:3000/gallery/demo-mia-jonahs-wedding
//
// The album goes into the database DATABASE_URL points at (from .env.local).
//
// Two of the generated photos double as pipeline checks: one is stored sideways with an EXIF
// rotation tag (it must display upright), one carries GPS + camera EXIF (it must be stripped).
import sharp from 'sharp';
import { ingestPhoto } from '../lib/gallery/ingest.ts';
import { db } from '../lib/db.ts';
import { createAlbum, getAlbumBySlug } from '../lib/gallery/repo.ts';
import { keys, newId, slugify } from '../lib/gallery/types.ts';
import { getStorage, storageDriver } from '../lib/storage/index.ts';

if (storageDriver() !== 'local') {
  console.error('Refusing to seed: set STORAGE_DRIVER=local (demo data must not go to Wasabi).');
  process.exit(1);
}

const TITLE = 'Demo — Mia & Jonah’s Wedding';
const SETS = ['Ceremony', 'Portraits', 'Reception'];
const ratios: [number, number][] = [[3, 2], [2, 3], [3, 2], [4, 5], [3, 2], [16, 9], [2, 3], [3, 2], [1, 1], [3, 2]];
// Warm, muted palettes in the site's tone: [sky top, sky bottom, far hills, near hills, accent]
const palettes = [
  ['#E9E4DA', '#D6CFC2', '#B9B2A6', '#8F8A80', '#5E5A54'],
  ['#E4E7E8', '#CDD3D5', '#A9B1B3', '#7D8689', '#4F575A'],
  ['#EDE3D8', '#DCC9B6', '#BFA58C', '#937A64', '#5F4C3E'],
  ['#E6E6E1', '#D2D2CB', '#B4B4AB', '#8A8A81', '#5A5A54'],
  ['#EAE1DF', '#D7C5C1', '#B9A19B', '#8E7570', '#5C4B48'],
];

function scene(w: number, h: number, seed: number) {
  const r = (n: number) => {
    const x = Math.sin(seed * 9301 + n * 49297) * 233280;
    return x - Math.floor(x);
  };
  const [s1, s2, far, near, acc] = palettes[seed % palettes.length];
  const hz = h * (0.5 + r(1) * 0.2);
  const hill = (base: number, amp: number, k: number) => {
    let d = `M0 ${h} L0 ${base}`;
    for (let x = 0; x <= w; x += w / 8) d += ` Q${x + w / 16} ${base - amp * (r(k + x) - 0.3)} ${x + w / 8} ${base - amp * (r(k + x + 1) - 0.5)}`;
    return d + ` L${w} ${h} Z`;
  };
  const sunX = w * (0.2 + r(2) * 0.6);
  const sunR = Math.min(w, h) * (0.05 + r(3) * 0.06);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s1}"/><stop offset="1" stop-color="${s2}"/></linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#s)"/>
    <circle cx="${sunX}" cy="${hz - h * 0.18}" r="${sunR}" fill="#F7F4EE" opacity=".85"/>
    <path d="${hill(hz, h * 0.12, 10)}" fill="${far}"/>
    <path d="${hill(hz + h * 0.12, h * 0.1, 20)}" fill="${near}"/>
    <rect x="${w * (0.3 + r(4) * 0.4)}" y="${hz + h * 0.02}" width="${w * 0.012}" height="${h * 0.16}" fill="${acc}"/>
    <circle cx="${w * (0.3 + r(4) * 0.4) + w * 0.006}" cy="${hz}" r="${w * 0.014}" fill="${acc}"/>
  </svg>`;
}

const storage = getStorage();
let album = await getAlbumBySlug(slugify(TITLE));
if (album) {
  console.log(`Album already exists: /gallery/${album.slug} (delete it from the admin page, or reset the database, to start over)`);
  process.exit(0);
}
album = await createAlbum({ title: TITLE, date: '2026-11-14', category: 'Wedding', sets: SETS });

const counts = [10, 8, 12];
let n = 0;
for (const [si, set] of SETS.entries()) {
  for (let k = 0; k < counts[si]; k++, n++) {
    const [rw, rh] = ratios[n % ratios.length];
    const long = 3000;
    let w = rw >= rh ? long : Math.round((long * rw) / rh);
    let h = rw >= rh ? Math.round((long * rh) / rw) : long;
    let img = sharp(Buffer.from(scene(w, h, n + 1))).jpeg({ quality: 88 });

    if (n === 3) {
      // Stored sideways (like a phone photo) with Orientation 6: must display as the portrait it is.
      const upright = await img.toBuffer();
      img = sharp(upright).rotate(-90).jpeg({ quality: 88 }).withMetadata({ orientation: 6 });
      [w, h] = [h, w];
    }
    if (n === 4) {
      img = img.withExifMerge({
        IFD0: { Make: 'Nikon', Model: 'D850', Artist: 'nowaki visuals' },
        IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '33/1 51/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '151/1 12/1 0/1' },
      });
    }
    const buf = await img.toBuffer();
    const photoId = newId();
    await storage.put(keys.original(album.id, photoId, 'jpg'), buf, 'image/jpeg');
    const filename = `MJ_${String(1000 + n).slice(1)}.jpg`;
    await ingestPhoto(storage, { album, photoId, contentType: 'image/jpeg', filename, set });
    process.stdout.write(`\r${n + 1} photos`);
  }
}
console.log(`\nDone: http://localhost:3000/gallery/${album.slug}`);
await db().$disconnect();
