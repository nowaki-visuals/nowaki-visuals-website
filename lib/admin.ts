// INTERIM admin check for the upload page and its API, until Clerk logins exist.
// Set ADMIN_TOKEN (a long random string) in the environment. If it is not set, every admin
// endpoint answers 404, so nothing is exposed by default.
import { timingSafeEqual } from 'node:crypto';

export function adminEnabled() {
  return !!process.env.ADMIN_TOKEN && process.env.ADMIN_TOKEN.length >= 16;
}

/** Returns a Response to send back if the request is not allowed, or null if it is. */
export function requireAdmin(req: Request): Response | null {
  if (!adminEnabled()) return new Response('Not found', { status: 404 });
  const want = Buffer.from(process.env.ADMIN_TOKEN!);
  const got = Buffer.from(req.headers.get('x-admin-token') || '');
  if (want.length !== got.length || !timingSafeEqual(want, got)) {
    return Response.json({ error: 'Wrong admin password.' }, { status: 401 });
  }
  return null;
}
