# nowaki visuals — website

Static website for **nowaki visuals** (Seigo Suzuki), event photography and videography in Naarm / Melbourne.

Plain HTML, CSS and JavaScript — no build step, no framework. Any static host can serve this folder as-is.

## Pages

| File | Page |
|------|------|
| `index.html` | Home — hero, about, services, packages, featured album, testimonials, latest work |
| `about.html` | About / founder |
| `services.html` | Packages, how it works, booking terms |
| `album.html` | List of client albums |
| `album-detail.html` | One album (demo password gate + gallery) |
| `qa.html` | Q&A |
| `news.html` | Notices (closures, pricing, updates) |
| `contact.html` | Enquiry form |

## Shared files

- `assets/site.css` — design tokens (colours, sizes) and all shared styles. Page-specific styles sit in each page's `<style>` block.
- `assets/site.js` — builds the **nav, call-to-action band and footer** on every page, plus scroll reveal, sliders and the lightbox. Edit nav links, phone, email, socials and ABN here.
- `assets/packages.js` — the **package cards** (names, prices, inclusions). Edit prices here; they appear on Home and Services.
- `assets/logo-*.png` — logo files.
- `api/enquiry.js` — Vercel serverless function behind the Contact form (see below).

## Contact form (Resend)

The form on `contact.html` posts to `/api/enquiry`, a Vercel serverless function that emails the enquiry through [Resend](https://resend.com). The email goes to `website@nowakivisuals.com.au` (**temporary while testing**; switch the default in `api/enquiry.js` back to `nowaki.visuals@gmail.com`), is sent from `enquiries@nowakivisuals.com.au`, and has the client's address as reply-to, so pressing Reply answers the client.

Set these in **Vercel → Project → Settings → Environment Variables** (Production and Preview):

| Variable | Required | Value |
|----------|----------|-------|
| `RESEND_API_KEY` | yes | Resend API key with sending access. Never commit it. |
| `ENQUIRY_TO` | no | Inbox for enquiries (default currently `website@nowakivisuals.com.au`, temporary) |
| `ENQUIRY_FROM` | no | Sender; its domain must be verified in Resend (default `nowaki visuals website <enquiries@nowakivisuals.com.au>`) |

`nowakivisuals.com.au` must be verified in Resend: its DNS records live at GoDaddy. After changing an environment variable, redeploy for it to take effect.

Spam protection: a hidden field that only bots fill in (`hp_nv`), and a check for submissions sent within 3 seconds of the page loading. These are **not dropped**: they're still emailed with **[Possible spam]** at the start of the subject, so a real client who trips a check (e.g. via browser autofill) is never lost.

The function only runs on Vercel. `python3 -m http.server` (below) serves the pages, but the form will show its error message locally.

## Preview locally

```bash
cd nowaki-visuals-website
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Still placeholder (search the code for `TODO(`)

### Photos
Every grey box is a `<div class="ph">` placeholder. To use a real photo, put the file in `assets/photos/` and add an `<img>` inside the box — the CSS already fills and crops it:

```html
<div class="ph about-img" data-label="studio / team portrait">
  <img src="assets/photos/studio.jpg" alt="Seigo at work in the studio">
</div>
```

Remove `data-label` once a real image is in. Export photos at about 2400px on the long edge, JPEG ~80% quality, to keep the site fast.

### Private albums — `TODO(gallery)` in `album.html` and `album-detail.html`
The album password (`nowaki`) is a **demo only** — it's checked in the browser and anyone can bypass it. Don't put real client photos behind it. The plan is to link each album to a private-gallery service, which handles passwords and downloads.

### Testimonials
`index.html` has two "Client testimonial to be supplied." entries in the `T` list near the bottom of the file.

### News
`news.html` notices are samples — edit the `<li class="item">` entries (newest first).
