// Admin check for the upload page's API. Admins are Clerk users with public metadata
// { "role": "admin" } (see lib/access.ts).
import { getViewer } from './access.ts';

/** Returns a Response to send back if the request is not allowed, or null if it is. */
export async function requireAdmin(): Promise<Response | null> {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: 'Please sign in.' }, { status: 401 });
  if (!viewer.admin) return Response.json({ error: 'This account can’t manage albums.' }, { status: 403 });
  return null;
}
