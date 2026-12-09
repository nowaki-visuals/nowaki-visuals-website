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
