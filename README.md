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

### Contact form — `TODO(form)` in `contact.html`
Submitting only shows the "Thanks" card; **no enquiry is sent**. Before launch, connect a form service (e.g. Web3Forms or Formspree, which email each enquiry to nowaki.visuals@gmail.com) or a backend.

### Private albums — `TODO(gallery)` in `album.html` and `album-detail.html`
The album password (`nowaki`) is a **demo only** — it's checked in the browser and anyone can bypass it. Don't put real client photos behind it. The plan is to link each album to a private-gallery service, which handles passwords and downloads.

### Testimonials
`index.html` has two "Client testimonial to be supplied." entries in the `T` list near the bottom of the file.

### News
`news.html` notices are samples — edit the `<li class="item">` entries (newest first).
