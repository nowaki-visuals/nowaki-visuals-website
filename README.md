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
| `app/layout.tsx` | Shell for every page: fonts, icon font, nav, footer |
| `app/site.css` | Design tokens (colours, sizes) and all shared styles |
| `app/page.tsx` | Home |
| `app/<page>/page.tsx` | About, Services, Album, Album detail, Q&A, News, Contact |
| `app/<page>/page.css` | That page's own styles, scoped under `.pg-<page>` so they can't affect other pages |
| `app/api/enquiry/route.ts` | `POST /api/enquiry`, the contact form's endpoint |
| `components/` | Nav, Footer, CTA band, package cards, slider, site-wide effects (scroll reveal, analytics clicks) |
| `lib/site.ts` | **Phone, email, socials, ABN**, and per-page title/description helper |
| `lib/packages.ts` | **Package names, prices and inclusions** (shown on Home and Services) |
| `lib/enquiry.ts` | Enquiry validation, spam checks and the email sent through Resend |
| `public/assets/` | Logos, and `photos/` for real photos. The enquiry email loads the logos from `/assets/`, so keep those paths. |
| `app/gallery/[slug]/` | Client gallery page (cover, set tabs, justified grid, favourites, viewer, downloads) |
| `app/admin/upload/` | Photo upload page (interim password, see below) |
| `app/api/admin/` | Admin API: create albums, sign uploads, process finished uploads, list / move / set cover / delete photos |
| `lib/images/process.ts` | **sharp**: rotation, sRGB, metadata removal, the four web sizes, blur preview |
| `lib/storage/` | Photo storage: Wasabi (`s3.ts`) or a local folder for development (`local.ts`) |
| `lib/gallery/` | Albums and photos: types, interim JSON index, upload processing, what the page receives |
| `scripts/seed-demo.ts` | Builds a demo gallery locally through the real pipeline |
| `next.config.ts` | Permanent redirects from the old `*.html` URLs |
| `vercel.json` | Tells Vercel this is a Next.js project |

Old links such as `/contact.html?package=event-story` redirect (308) to `/contact?package=event-story`.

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

**Environment variables** (Vercel → Settings → Environment Variables; never commit them):

| Variable | Value |
|----------|-------|
| `S3_BUCKET` | Wasabi bucket name, e.g. `nowaki-galleries`. Keep it private (no public access). |
| `S3_REGION` | e.g. `ap-southeast-2` (Wasabi Sydney) |
| `S3_ENDPOINT` | e.g. `https://s3.ap-southeast-2.wasabisys.com` |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | A Wasabi access key limited to that bucket |
| `ADMIN_TOKEN` | Interim upload password, at least 16 random characters. If unset, the upload page and API return 404. |
| `STORAGE_DRIVER` | Optional. `local` stores in `.data/storage/` (development only). Default: Wasabi if `S3_BUCKET` is set. |

**Wasabi bucket CORS.** The browser uploads directly to the bucket, so the bucket must allow it. In the Wasabi console, open the bucket → Settings → CORS and set:

```xml
<CORSConfiguration>
  <CORSRule>
    <AllowedOrigin>https://nowakivisuals.com.au</AllowedOrigin>
    <AllowedOrigin>http://localhost:3000</AllowedOrigin>
    <AllowedMethod>PUT</AllowedMethod>
    <AllowedMethod>GET</AllowedMethod>
    <AllowedHeader>*</AllowedHeader>
    <MaxAgeSeconds>3000</MaxAgeSeconds>
  </CORSRule>
</CORSConfiguration>
```

**Try it locally** without a Wasabi account:

```bash
STORAGE_DRIVER=local node scripts/seed-demo.ts       # 30 generated demo photos
STORAGE_DRIVER=local ADMIN_TOKEN=pick-a-long-local-password npm run dev
# gallery: http://localhost:3000/gallery/demo-mia-jonahs-wedding
# upload:  http://localhost:3000/admin/upload
```

Delete `.data/` to start over.

**Stopgaps, to replace before real client photos go up: `TODO(gallery)`**
- **Photo index.** Albums and photos are recorded in `.data/gallery.json`. That only works on a machine with a disk that persists, so not on Vercel. It gets replaced by the Neon Postgres database (same functions in `lib/gallery/repo.ts`).
- **Upload password.** `ADMIN_TOKEN` stands in for Clerk logins.
- **Gallery access.** Anyone with the link can see a gallery (it is hidden from search engines). Client logins come with Clerk.
- **Favourites.** Saved in the visitor's browser only, until the database exists.
- **Download period.** The page says downloads are available for 90 days after the album was created (package terms). Nothing removes them yet.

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
