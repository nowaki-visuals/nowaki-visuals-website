// GET /api/gallery/<slug>/downloads  fresh signed download links for every photo in the album.
// "Download all" can run for longer than a signed link lives, so it asks for new links as it goes.
// Same access as the gallery page itself: the album's clients and admins. Clients only until the
// album's download date (lib/gallery/policy.ts); admins always.
import { getViewer, signedInAccess } from '@/lib/access';
import { downloadLevel } from '@/lib/gallery/policy';
import { getAlbumWithPhotos } from '@/lib/gallery/repo';
import { downloadLinks } from '@/lib/gallery/view';
import { getStorage, storageDriver } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  if (!storageDriver()) return new Response('Not found', { status: 404 });
  const data = await getAlbumWithPhotos((await ctx.params).slug);
  const access = data && (await signedInAccess(await getViewer(), data.album.id));
  if (!data || !access) return Response.json({ error: 'Album not found.' }, { status: 404 });
  const level = downloadLevel(access, data.album.downloadsUntil);
  if (level === 'none') return Response.json({ error: 'Downloads for this gallery have ended.' }, { status: 403 });
  const storage = getStorage();
  const entries = await Promise.all(data.photos.map(async (p) => [p.id, await downloadLinks(storage, p, level)] as const));
  return Response.json({ links: Object.fromEntries(entries) }, { headers: { 'Cache-Control': 'private, no-store' } });
}
