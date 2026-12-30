// STAND-IN: free stock photos (CC0, StockSnap / rawpixel via Openverse). They are NOT nowaki
// visuals' work. Live on the site as a stand-in from 2026-12-10 (Eeva's decision) until Seigo's own
// photos (public/assets/photos/) replace each slot, planned for 2026-12-11.
// Sources: public/assets/photos/preview/CREDITS.md
// TODO(photos): swap for Seigo's photos.

const P = '/assets/photos/preview';

export type PreviewPhoto = { src: string; alt: string };
const ph = (name: string, alt: string): PreviewPhoto => ({ src: `${P}/${name}.webp`, alt });

export const HERO_PHOTOS: PreviewPhoto[] = Array.from({ length: 10 }, (_, i) =>
  ph(`hero-${String(i + 1).padStart(2, '0')}`, ''),
);

export const PREVIEW = {
  studio: ph('studio', 'Video camera on set'),
  featured: ph('featured', 'Guests with sparklers at a wedding send-off'),
  client: ph('client', 'Ring exchange at a wedding'),
  cruise: ph('cruise', 'Harbour at sunset'),
  wedding: ph('wedding', 'Couple watching the sunset'),
  volleyball: ph('volleyball', 'Indoor volleyball match'),
  aboutCrew: ph('about-crew', 'Camera on a dark table'),
  aboutPortrait: ph('about-portrait', 'Close-up of a camera lens'),
  cta: ph('cta', 'Wedding aisle on a beach'),
  albumCover: ph('album-cover', 'Bride and groom in a garden at night'),
};

/** Demo album page (/album-detail), in display order. */
export const ALBUM_PHOTOS: PreviewPhoto[] = Array.from({ length: 12 }, (_, i) =>
  ph(`album-${String(i + 1).padStart(2, '0')}`, `Wedding photo ${i + 1}`),
);
