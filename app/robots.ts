import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

// Served at /robots.txt. Everything public may be crawled; private areas may not.
// /admin, /gallery, /sign-in and /sign-up arrive with the client-gallery branch (listing them now is harmless).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/admin', '/gallery', '/sign-in', '/sign-up'],
    },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
