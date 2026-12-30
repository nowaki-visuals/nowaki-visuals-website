import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// /account is where sign-in lands: it sends admins to /admin and a client to their gallery.
// Pages that need a signed-in person: signed-out visitors are sent to /sign-in and come back
// afterwards. Who may open what (admin, the album's client) is checked by the page itself
// (lib/access.ts). Guest links to a gallery skip sign-in (below). The matching APIs (/api/admin,
// /api/gallery) check access themselves and answer 401/403/404 as JSON. Everything else on the
// site stays public.
const needsSignIn = createRouteMatcher(["/admin(.*)", "/gallery(.*)", "/account"]);

const isGallery = createRouteMatcher(["/gallery(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  // Guest links (/gallery/<slug>?g=<token>) open without signing in; the page checks the token.
  if (isGallery(req) && req.nextUrl.searchParams.has("g")) return;
  if (needsSignIn(req)) await auth.protect();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
