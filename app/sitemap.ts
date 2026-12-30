import type { MetadataRoute } from 'next';
import { BOOKING_ENABLED } from '@/lib/booking';
import { SITE } from '@/lib/site';

// Public pages for search engines, served at /sitemap.xml. Add new public pages here.
// Private areas (client gallery, admin, sign-in) stay out; see app/robots.ts.
const PAGES: { path: string; priority: number }[] = [
  { path: '/', priority: 1 },
  { path: '/services', priority: 0.9 },
  { path: '/about', priority: 0.8 },
  { path: '/contact', priority: 0.8 },
  // Online booking, listed only once CAL_LINK is set in lib/booking.ts.
  ...(BOOKING_ENABLED ? [{ path: '/book', priority: 0.7 }] : []),
  { path: '/album', priority: 0.6 },
  { path: '/album-detail', priority: 0.5 },
  { path: '/qa', priority: 0.6 },
  { path: '/news', priority: 0.5 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map(({ path, priority }) => ({
    url: path === '/' ? SITE.url : `${SITE.url}${path}`,
    priority,
  }));
}
