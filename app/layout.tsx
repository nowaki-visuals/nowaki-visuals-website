import { ClerkProvider } from '@clerk/nextjs';
import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import SiteEffects from '@/components/SiteEffects';
import { SITE, TAGLINE } from '@/lib/site';
import './site.css';

const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-inter', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400'], variable: '--font-mono', display: 'swap' });

// Browser-tab and home-screen icons come from app/favicon.ico, app/icon.png and app/apple-icon.png;
// the share image from app/opengraph-image.tsx. Pages set their own title etc. with pageMeta() in lib/site.ts;
// these defaults cover pages that don't (e.g. the 404 page).
export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { absolute: `${SITE.name} — ${TAGLINE}` },
  description: `${TAGLINE}. Photography and videography for events, based in Naarm.`,
  openGraph: { type: 'website', siteName: SITE.name, locale: 'en_AU' },
  twitter: { card: 'summary_large_image' },
};

// Business details for search engines (schema.org JSON-LD), built from lib/site.ts.
// Deliberately no street address, opening hours, ratings or prices.
const BUSINESS_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'ProfessionalService',
  '@id': `${SITE.url}/#business`,
  name: SITE.name,
  description: TAGLINE,
  url: SITE.url,
  logo: `${SITE.url}/assets/logo-full.png`,
  image: `${SITE.url}/assets/logo-full.png`,
  telephone: SITE.phoneHref.replace('tel:', ''),
  email: SITE.email,
  areaServed: {
    '@type': 'City',
    name: 'Melbourne',
    containedInPlace: { '@type': 'State', name: 'Victoria', containedInPlace: { '@type': 'Country', name: 'Australia' } },
  },
  sameAs: [SITE.instagram, SITE.linkedin],
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#F7F7F5',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // data-scroll-behavior: keeps the CSS smooth scrolling for in-page links without
    // smooth-scrolling to the top on every page change.
    <html lang="en" data-scroll-behavior="smooth" className={`${inter.variable} ${mono.variable}`}>
      <head>
        {/* Icon font: boxicons 2.1.4, served from this site (public/vendor/) so no third-party CDN sees visitors. */}
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/vendor/boxicons-2.1.4/css/boxicons.min.css" />
      </head>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(BUSINESS_JSON_LD).replace(/</g, '\\u003c') }}
        />
        <ClerkProvider>
          <Nav />
          {children}
          <Footer />
          <SiteEffects />
        </ClerkProvider>
      </body>
    </html>
  );
}
