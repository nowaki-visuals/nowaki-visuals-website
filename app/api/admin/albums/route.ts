// GET  /api/admin/albums  list albums (for the upload page)
// POST /api/admin/albums  create an album { title, date, category, sets }
import { requireAdmin } from '@/lib/admin';
import { createAlbum, listAlbums } from '@/lib/gallery/repo';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  return Response.json({ albums: await listAlbums() });
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const title = str(b?.title, 120);
  const date = str(b?.date, 10);
  const category = str(b?.category, 40) || 'Event';
  const sets = Array.isArray(b?.sets) ? [...new Set(b.sets.map((s) => str(s, 40)).filter(Boolean))].slice(0, 12) : [];
  if (!title) return Response.json({ error: 'Give the album a title.' }, { status: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ error: 'Pick the event date.' }, { status: 400 });
  return Response.json({ album: await createAlbum({ title, date, category, sets }) });
}
