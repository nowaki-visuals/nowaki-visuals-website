// GET /api/gallery/<slug>/downloads[?g=<guest token>]  fresh signed download links for the album.
// "Download all" can run for longer than a signed link lives, so it asks for new links as it goes.
// Same access as the gallery page itself: the album's clients and admins, or a guest link that
// allows downloads (only its sets and sizes). Clients and guests only until the album's download
// date (lib/gallery/policy.ts); admins always.
import type { NextRequest } from 'next/server';
import { getViewer, guestAccess, signedInAccess } from '@/lib/access';
import { canSeePhoto, downloadLevel } from '@/lib/gallery/policy';
import { getAlbumWithPhotos } from '@/lib/gallery/repo';
import { downloadLinks } from '@/lib/gallery/view';
import { getStorage, storageDriver } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  if (!storageDriver()) return new Response('Not found', { status: 404 });
  const data = await getAlbumWithPhotos((await ctx.params).slug);
  const token = req.nextUrl.searchParams.get('g');
  const access = data && ((await signedInAccess(await getViewer(), data.album.id)) ?? (token !== null ? await guestAccess(data.album.id, token) : null));
  if (!data || !access) return Response.json({ error: 'Album not found.' }, { status: 404 });
  const level = downloadLevel(access, data.album.downloadsUntil);
  if (level === 'none') return Response.json({ error: 'Downloads aren’t available for this gallery.' }, { status: 403 });
  const storage = getStorage();
  const photos = data.photos.filter((p) => canSeePhoto(access, p));
  const entries = await Promise.all(photos.map(async (p) => [p.id, await downloadLinks(storage, p, level)] as const));
  return Response.json({ links: Object.fromEntries(entries) }, { headers: { 'Cache-Control': 'private, no-store' } });
}
