# nowaki visuals — website

Website for **nowaki visuals** (Seigo Suzuki), event photography and videography in Naarm / Melbourne.

Built with **Next.js (App Router) + TypeScript**, hosted on **Vercel**. Pushing to `main` deploys to production (nowakivisuals.com.au); other branches get preview deploys.

## Run it locally

Needs Node.js 22 or newer.

```bash
npm install
npm run dev        # http://localhost:3000, reloads as you edit
npm test           # enquiry-email tests
npm run build      # production build (what Vercel runs); then `npm start` to serve it
```

The contact form needs `RESEND_API_KEY` to actually send. Without it, the form shows its error message. To try it locally, put the key in `.env.local` (git-ignored, never commit it).

## Where things are

| Path | What |
|------|------|
| `app/layout.tsx` | Shell for every page: fonts, icon font, nav, footer, default metadata, business JSON-LD |
| `app/site.css` | Design tokens (colours, sizes) and all shared styles |
| `app/page.tsx` | Home |
| `app/<page>/page.tsx` | About, Services, Album, Album detail, Q&A, News, Contact |
| `app/<page>/page.css` | That page's own styles, scoped under `.pg-<page>` so they can't affect other pages |
| `app/api/enquiry/route.ts` | `POST /api/enquiry`, the contact form's endpoint |
| `components/` | Nav, Footer, CTA band, package cards, slider, site-wide effects (scroll reveal, in-app page history for enquiries) |
| `lib/site.ts` | **Phone, email, socials, ABN**, and per-page title/description helper |
| `lib/packages.ts` | **Package names, prices and inclusions** (shown on Home and Services) |
| `lib/booking.ts` | **Cal.com booking** (`CAL_LINK` username, `PACKAGE_EVENTS` event per package). Each card's "Book here" opens that event's calendar in a pop-up (`components/BookButton.tsx`; Custom = free 15-minute call); "Enquire now" goes to the contact form. Empty `CAL_LINK` = booking off: cards show only "Enquire now" |
| `lib/enquiry.ts` | Enquiry validation, spam checks and the email sent through Resend |
| `public/assets/` | Logos, and `photos/` for real photos. The enquiry email loads the logos from `/assets/`, so keep those paths. |
| `app/gallery/[slug]/` | Client gallery page (cover, set tabs, justified grid, favourites, viewer, downloads) |
| `app/admin/` | Admin start page: every client album, searchable; each row opens it on the upload page |
| `app/admin/upload/` | Photo upload page (admins only, see *Sign-in and access*) |
| `proxy.ts`, `lib/access.ts`, `lib/admin.ts` | Sign-in (Clerk) and who may open what |
| `app/api/admin/` | Admin API: create albums, sign uploads, process finished uploads, list / move / set cover / delete photos |
| `lib/images/process.ts` | **sharp**: rotation, sRGB, metadata removal, the four web sizes, blur preview |
| `lib/storage/` | Photo storage: Wasabi (`s3.ts`) or a local folder for development (`local.ts`) |
| `lib/gallery/` | Albums and photos: types, database functions (`repo.ts`), upload processing, what the page receives |
| `lib/db.ts`, `prisma/` | Database connection (Neon Postgres via Prisma), schema and migrations |
| `scripts/seed-demo.ts` | Builds a demo gallery locally through the real pipeline |
| `next.config.ts` | Permanent redirects from the old `*.html` URLs |
| `vercel.json` | Tells Vercel this is a Next.js project |

Old links such as `/contact.html?package=event-story` redirect (308) to `/contact?package=event-story`.

## Search and sharing

| What | Where |
|------|-------|
| Icon font (boxicons 2.1.4), served from this site instead of unpkg.com, so no third party sees visitors | `public/vendor/boxicons-2.1.4/` (linked in `app/layout.tsx`) |
| Browser-tab and home-screen icons, made from the logo mark | `app/favicon.ico`, `app/icon.png`, `app/apple-icon.png` |
| Sitemap (public pages) at `/sitemap.xml`. Add new public pages to its list | `app/sitemap.ts` |
| `/robots.txt`: allows public pages, blocks `/api/`, `/admin`, `/gallery`, `/sign-in`, `/sign-up` | `app/robots.ts` |
| Share preview image (1200×630, generated at build time, no photos) used by every page | `app/opengraph-image.tsx` (fonts in `lib/og/`) |
| Title, description, canonical URL, Open Graph and Twitter tags per page | `pageMeta()` in `lib/site.ts`; pass `{ path: '/page' }` |
| Business details for search engines (schema.org JSON-LD, no street address) | `app/layout.tsx` |
| 404 page, with nav and footer | `app/not-found.tsx` |
| Privacy policy (**draft**, to be approved by Seigo), linked from the footer | `app/privacy/page.tsx` |

## Contact form (Resend)

The form posts to `/api/enquiry`, which emails the enquiry through [Resend](https://resend.com). It goes to `website@nowakivisuals.com.au` (**temporary while testing**; switch `DEFAULT_TO` in `lib/enquiry.ts` back to `nowaki.visuals@gmail.com`), is sent from `enquiries@nowakivisuals.com.au`, and has the client's address as reply-to, so pressing Reply answers the client.

Set these in **Vercel → Project → Settings → Environment Variables**:

| Variable | Required | Value |
|----------|----------|-------|
| `RESEND_API_KEY` | yes | Resend API key with sending access. Never commit it. |
| `ENQUIRY_TO` | no | Inbox for enquiries (default currently `website@nowakivisuals.com.au`, temporary) |
| `ENQUIRY_FROM` | no | Sender; its domain must be verified in Resend (default `nowaki visuals website <enquiries@nowakivisuals.com.au>`) |

`nowakivisuals.com.au` must be verified in Resend: its DNS records live at GoDaddy. After changing an environment variable, redeploy for it to take effect.

Spam protection: a hidden field that only bots fill in (`hp_nv`), and a check for submissions sent within 3 seconds of the page loading. These are **not dropped**: they're still emailed with **[Possible spam]** at the start of the subject, so a real client who trips a check (e.g. via browser autofill) is never lost.

## Photo galleries (Wasabi + sharp)

**How an upload works.** On `/admin/upload` the browser asks the server for a signed upload link for each file, then sends the original **straight to Wasabi**: photos never pass through Vercel, which caps requests at 4.5 MB. When a file has arrived, the server reads it back and uses sharp to:

1. turn it upright using the camera's rotation tag
2. convert it to sRGB, so colours match in every browser
3. **remove all metadata** (GPS location, camera serial number, software)
4. write four versions, never enlarging a small original:

| Version | Size | Format | Used for |
|---------|------|--------|----------|
| `sm` | 640 px wide | WebP | grid on phones |
| `md` | 1280 px wide | WebP | grid on laptops / sharp screens |
| `lg` | 2400 px long edge | WebP | full-screen viewer |
| `dl` | 2400 px long edge | JPEG | "Web size" download |

It also makes a ~20 px blurred preview, which is shown while the photo loads. The original is kept untouched for the "Full resolution" download. The bucket is private: the gallery page hands out signed links that expire after at most 2 hours. Links are re-signed once an hour, so a browser can reuse photos it has already downloaded. Accepted: JPEG, PNG, WebP, TIFF, up to 100 MB each (no limit on photos per album). iPhone HEIC must be exported as JPEG first.

**Download all.** The gallery bar has a "Download all" dropdown: whole album (one folder per set), any single set, or the client's favourites, at full resolution or web size, with the total size shown for each option. The zip is built **in the client's browser** from the stored photos, so no server has to zip 10-15 GB. In Chrome or Edge on a computer the client picks where to save, and the zip streams straight to disk at any size. Other browsers build it in memory, so large downloads come in parts (1 GB on computers, 300 MB on phones), each saved with a click. Download links are refreshed during long downloads (`/api/gallery/<slug>/downloads`). The bucket's CORS rule must allow `GET` from the site (included below).

**Managing an album.** Under the upload area, "In this album" lists every photo. From there Seigo can make a photo the cover (the large photo at the top of the gallery), move it to another set, or delete it; deleting also removes its files from storage. Every change is live straight away, and there is no save step. If the cover is deleted, the album's first photo becomes the cover.

**Environment variables** (Vercel → Settings → Environment Variables; never commit them). `.env.example` lists every name; copy it to `.env.local` for local development and fill in the values yourself.

| Variable | Value |
|----------|-------|
| `DATABASE_URL` | Neon connection string, **pooled** (host contains `-pooler`). Neon → Connect. |
| `DATABASE_URL_UNPOOLED` | Neon connection string with pooling off. Only used to apply migrations. |
| `S3_BUCKET` | Wasabi bucket name, e.g. `nowaki-galleries`. Keep it private (no public access). |
| `S3_REGION` | e.g. `ap-southeast-2` (Wasabi Sydney) |
| `S3_ENDPOINT` | e.g. `https://s3.ap-southeast-2.wasabisys.com` |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | A Wasabi access key limited to that bucket |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk keys. Locally, `npx clerk@latest env pull` writes them. |
| `GUEST_LINK_SECRET` | A long random string (e.g. `openssl rand -base64 48`) that guest links are made from. Seigo adds it in Vercel; changing it changes every guest link. Without it, guest links are off in production (development uses a fixed dev-only value). |
| `STORAGE_DRIVER` | Optional. `local` stores in `.data/storage/` (development only). Default: Wasabi if `S3_BUCKET` is set. |

**Wasabi bucket CORS.** The browser uploads directly to the bucket and builds "Download all" zips from it, so the bucket must allow both. In the Wasabi console, open the bucket → Settings → **Permissions** → **Cross-Origin Resource Sharing (CORS)** and save this (the editor takes JSON; it rejects the older XML form):

```json
[
  {
    "AllowedOrigins": ["https://nowakivisuals.com.au", "http://localhost:3001"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3000
  }
]
```

`localhost:3001` is for local development (port 3000 is often taken on the dev laptop). Vercel preview URLs are not listed, so uploads on a preview deployment are blocked by the browser; test uploads locally or on the live domain.

**The bucket (set up 2026-12-30).** `nowaki-galleries`, Wasabi Sydney (`ap-southeast-2`), private, versioning, Object Lock and logging off. The website uses the API-only user `nowaki-website` with the policy `nowaki-galleries-website`, which allows only this bucket:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": ["s3:ListBucket", "s3:GetBucketLocation"], "Resource": "arn:aws:s3:::nowaki-galleries" },
    { "Effect": "Allow", "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"], "Resource": "arn:aws:s3:::nowaki-galleries/*" }
  ]
}
```

`s3:ListBucket` is needed so a missing file answers 404 (the app treats that as "gone"); without it Wasabi answers 403.

**Database.** Albums, photos and (soon) client access live in Postgres on Neon (AWS Sydney); Vercel functions run in Sydney too (`vercel.json` → `syd1`). The schema is `prisma/schema.prisma`. After changing it, run `npx prisma migrate dev --name <what-changed>` to create a migration in `prisma/migrations/`, and commit it. `npm run db:migrate` applies migrations to the database in `DATABASE_URL_UNPOOLED`. Run it against production before deploying code that needs a new migration. The Prisma client is generated into `lib/generated/` (not committed) on `npm install` and `npm run build`.

**Tests.** `npm test` runs everything; the database tests are skipped unless `TEST_DATABASE_URL` points at a throwaway Postgres on this machine (it is wiped each run):

```bash
npx prisma dev --name nowaki-test --detach            # prints a postgres://localhost:… URL
TEST_DATABASE_URL='postgres://…' npm test
```

**Try it locally** without a Wasabi account (needs `DATABASE_URL` in `.env.local`):

```bash
npx prisma migrate deploy                             # create the tables
STORAGE_DRIVER=local node --env-file-if-exists=.env.local scripts/seed-demo.ts   # 30 generated demo photos
STORAGE_DRIVER=local npx next dev -H localhost   # use localhost, not 127.0.0.1, with Clerk
# gallery: http://localhost:3000/gallery/demo-mia-jonahs-wedding
# upload:  http://localhost:3000/admin/upload
```

`.data/` holds the local photo files.

**Sign-in and access (Clerk).** People sign in with an emailed code (no passwords).
- **Admin pages:** signed in as an admin, the account menu (top right) has *Clients & albums* (`/admin`) and *Upload photos*. `/admin/upload?album=<slug>` opens a given album; `?new=1` opens the new-album form.
- **Admins** (Seigo) are Clerk users with public metadata `{"role": "admin"}`: Clerk dashboard → Users → the user → Metadata → Public. Only admins can open `/admin/upload` and its API; anyone else gets a 404.
- **Clients:** when Seigo creates an album he enters the client's email(s), and can change them later under "Who can open this album". A client signs in with that email and sees only their own albums. It works before the client has an account: they just sign up with that address. Only verified emails count.
- Signed-out visitors to `/admin/...` or `/gallery/...` are sent to `/sign-in` and come back afterwards. Someone signed in whose email isn't on the list sees "Gallery not found" (the same as a wrong link, so album links can't be guessed).

**Favourites** are saved to the client's account (`Favourite` table), so they follow them to any device. The heart changes at once and is saved in the background (`PUT`/`DELETE /api/gallery/<slug>/favourites/<photoId>`; `GET` lists them). Favourites saved in a browser by the earlier version are moved into the account the first time the client opens the gallery there. "Download all → Favourites" uses the saved list.

**Guest link.** The album's client can share the gallery with family and friends. On the gallery page, *Share with guests* opens the settings (admins see the same settings on the admin album page and can change or turn off any album's link):
- **On / off.** Off stops the link at once; turning it back on revives the same link.
- **Guests can:** view only (default), web-size downloads, or full resolution (which includes web size).
- **Sets guests see:** all (default) or chosen sets.
- **Reset link:** makes a new link; the old one stops working at once.

Guests open `/gallery/<slug>?g=<token>` without signing in. They see no favourites and no client controls, only the photos of their sets, and download links are signed only for the sizes their link allows. Guest downloads also end with the album's download window. The token isn't stored: it is worked out from the album and a version number (`GuestLink.version`) with `GUEST_LINK_SECRET` (HMAC-SHA256, 192 bits), so the settings always show the current link with *Copy link*, on any device. *Reset link* adds 1 to the version, which changes the link and stops the old one. API: `GET/PATCH /api/gallery/<slug>/guest-link`, `POST …/guest-link/reset` (album clients and admins only).

**Download window.** Each album has a "downloads until" date (`Album.downloadsUntil`), set to the day it was created + 90 days (package terms). Seigo can extend or shorten it on the admin album page (`/admin/upload?album=<slug>` → *Downloads until*). Dates are Melbourne dates: downloads stay open until the end of that day. After it, the gallery can still be viewed, but the page offers no downloads ("Downloads ended on … Contact nowaki visuals to extend."), no download links are signed, and `/api/gallery/<slug>/downloads` answers 403. Admins can always download. A link signed just before the end keeps working for up to 2 hours (signed links can't be recalled). The rules live in `lib/gallery/policy.ts`.

## Still placeholder (search the code for `TODO(`)

### Photos
Every grey box is a `<div className="ph">` placeholder. To use a real photo, put the file in `public/assets/photos/` and add an `<img>` inside the box; the CSS already fills and crops it:

```tsx
<div className="ph about-img">
  <img src="/assets/photos/studio.jpg" alt="Seigo at work in the studio" />
</div>
```

Remove `data-label` once a real image is in. Export photos at about 2400px on the long edge, JPEG ~80% quality, to keep the site fast.

### Private albums: `TODO(gallery)`
The album password (`nowaki`) in `app/album-detail/AlbumGallery.tsx` is a **demo only**. It's checked in the browser and anyone can bypass it, so never put real client photos behind it. The real gallery is `/gallery/<slug>` (see **Photo galleries** above). The `/album-detail` design page stays until real albums are live.

### Testimonials
`app/Testimonials.tsx` has two "Client testimonial to be supplied." entries.

### News
The notices in `app/news/page.tsx` are samples. Edit the `NOTICES` list (newest first).
