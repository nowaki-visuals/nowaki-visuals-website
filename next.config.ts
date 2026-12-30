import type { NextConfig } from 'next';

// Old static-site URLs (e.g. /contact.html?package=event-story) keep working:
// they redirect permanently (308) to the clean paths, and the query string is kept.
const OLD_PAGES = ['about', 'services', 'album', 'qa', 'news', 'contact'];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The vendored icon font lives under a versioned folder, so browsers may cache it for a year.
  async headers() {
    return [
      {
        source: '/vendor/boxicons-2.1.4/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
  async redirects() {
    return [
      { source: '/index.html', destination: '/', permanent: true },
      // The design's demo album (client-side password) is gone: client photos live in the real,
      // signed-in gallery (/account → /gallery/<slug>). Old links land on the public Album page.
      { source: '/album-detail', destination: '/album', permanent: true },
      { source: '/album-detail.html', destination: '/album', permanent: true },
      ...OLD_PAGES.map((p) => ({ source: `/${p}.html`, destination: `/${p}`, permanent: true })),
      // The old standalone booking page; booking now happens from the package cards.
      { source: '/book', destination: '/services#packages', permanent: false },
    ];
  },
};

export default nextConfig;
