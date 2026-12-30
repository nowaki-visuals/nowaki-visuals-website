// Who is looking, and what they may open. Sign-in is Clerk (email code).
//   Admin  = a Clerk user with public metadata { "role": "admin" } (Seigo; set in the Clerk dashboard
//            → Users → the user → Metadata, or with the Clerk CLI).
//   Client = a signed-in user whose verified email is on the album's client list (set by Seigo on
//            the upload page). The list works before the client has an account.
import { auth, currentUser } from '@clerk/nextjs/server';
import { isAlbumClient } from './gallery/repo.ts';
import type { Access } from './gallery/policy.ts';

export type Viewer = { userId: string; admin: boolean; emails: string[] };

export async function getViewer(): Promise<Viewer | null> {
  const { userId } = await auth();
  if (!userId) return null;
  const user = await currentUser();
  if (!user) return null;
  return {
    userId,
    admin: (user.publicMetadata as { role?: unknown } | null)?.role === 'admin',
    // Only verified addresses count, so nobody gets in by typing someone else's email.
    emails: user.emailAddresses.filter((e) => e.verification?.status === 'verified').map((e) => e.emailAddress.toLowerCase()),
  };
}

export async function canOpenAlbum(viewer: Viewer | null, albumId: string): Promise<boolean> {
  if (!viewer) return false;
  if (viewer.admin) return true;
  return isAlbumClient(albumId, viewer.emails);
}

/** How a signed-in person sees an album (admin or client), or null if they can't open it. */
export async function signedInAccess(viewer: Viewer | null, albumId: string): Promise<Access | null> {
  if (!viewer) return null;
  if (viewer.admin) return { kind: 'admin' };
  return (await isAlbumClient(albumId, viewer.emails)) ? { kind: 'client' } : null;
}
