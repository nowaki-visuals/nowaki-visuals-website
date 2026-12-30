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
| `components/` | Nav, Footer, CTA band, package cards, slider, site-wide effects (scroll reveal, analytics clicks) |
| `lib/site.ts` | **Phone, email, socials, ABN**, and per-page title/description helper |
| `lib/packages.ts` | **Package names, prices and inclusions** (shown on Home and Services) |
| `lib/booking.ts` | **Cal.com booking** (`CAL_LINK` username, `PACKAGE_EVENTS` event per package). Each card's "Book here" opens that event's calendar in a pop-up (`components/BookButton.tsx`; Custom = free 15-minute call); "Enquire now" goes to the contact form. Empty `CAL_LINK` = booking off: cards show only "Enquire now" |
| `lib/enquiry.ts` | Enquiry validation, spam checks and the email sent through Resend |
| `public/assets/` | Logos, and `photos/` for real photos. The enquiry email loads the logos from `/assets/`, so keep those paths. |
| `next.config.ts` | Permanent redirects from the old `*.html` URLs; `/book` (old booking page) redirects to `/services#packages` |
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
The album password (`nowaki`) in `app/album-detail/AlbumGallery.tsx` is a **demo only**. It's checked in the browser and anyone can bypass it, so never put real client photos behind it. The real gallery will be custom: the server checks access and serves photos through short-lived signed links.

### Testimonials
`app/Testimonials.tsx` has two "Client testimonial to be supplied." entries.

### News
The notices in `app/news/page.tsx` are samples. Edit the `NOTICES` list (newest first).
