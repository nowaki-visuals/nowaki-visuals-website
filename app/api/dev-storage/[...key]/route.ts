// Development stand-in for Wasabi's signed links (STORAGE_DRIVER=local only; 404 otherwise).
// GET serves a stored file, PUT stores an upload. Both require a valid, unexpired signature.
import { attachment } from '@/lib/storage/types';
import { filePath, readLocalType, verifyLocal, writeLocal } from '@/lib/storage/local';
import { storageDriver } from '@/lib/storage';
import { readFile } from 'node:fs/promises';

export const dynamic = 'force-dynamic';

function parse(req: Request, key: string[], op: 'get' | 'put') {
  const q = new URL(req.url).searchParams;
  const o = {
    op,
    key: key.map(decodeURIComponent).join('/'),
    exp: Number(q.get('exp')),
    ct: q.get('ct') ?? undefined,
    dl: q.get('dl') ?? undefined,
  };
  return { o, error: q.get('op') === op ? verifyLocal(o, q.get('sig')) : 'wrong operation' };
}

export async function GET(req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  if (storageDriver() !== 'local') return new Response('Not found', { status: 404 });
  const { o, error } = parse(req, (await ctx.params).key, 'get');
  if (error) return new Response(error, { status: 403 });
  try {
    const body = await readFile(filePath(o.key));
    return new Response(new Uint8Array(body), {
      headers: {
        'Content-Type': await readLocalType(o.key),
        'Cache-Control': 'private, max-age=3600',
        ...(o.dl ? { 'Content-Disposition': attachment(o.dl) } : {}),
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}

export async function PUT(req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  if (storageDriver() !== 'local') return new Response('Not found', { status: 404 });
  const { o, error } = parse(req, (await ctx.params).key, 'put');
  if (error) return new Response(error, { status: 403 });
  if (req.headers.get('content-type') !== o.ct) return new Response('Content-Type does not match the signed upload', { status: 400 });
  await writeLocal(o.key, Buffer.from(await req.arrayBuffer()), o.ct!);
  return new Response(null, { status: 200 });
}
