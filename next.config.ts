import type { NextConfig } from 'next';

// Old static-site URLs (e.g. /contact.html?package=event-story) keep working:
// they redirect permanently (308) to the clean paths, and the query string is kept.
const OLD_PAGES = ['about', 'services', 'album', 'album-detail', 'qa', 'news', 'contact'];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return [
      { source: '/index.html', destination: '/', permanent: true },
      ...OLD_PAGES.map((p) => ({ source: `/${p}.html`, destination: `/${p}`, permanent: true })),
    ];
  },
};

export default nextConfig;
