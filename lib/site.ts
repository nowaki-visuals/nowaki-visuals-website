import type { Metadata } from 'next';

/** Business details shown in the nav, footer and contact page. Edit them here. */
export const SITE = {
  name: 'nowaki visuals',
  url: 'https://nowakivisuals.com.au',
  email: 'nowaki.visuals@gmail.com',
  phone: '0490 011 509',
  phoneHref: 'tel:+61490011509',
  instagram: 'https://www.instagram.com/nowaki_visuals',
  instagramHandle: '@nowaki_visuals',
  linkedin: 'https://www.linkedin.com/company/nowaki-visuals/',
  legal: 'Seigo Suzuki trading as nowaki visuals · ABN 97 150 982 932',
};

/**
 * Per-page <title>, description and Open Graph tags.
 * Next.js replaces (not merges) openGraph from the layout, so every page builds the full set here.
 * `absolute` skips the " — nowaki visuals" suffix (used by the home page).
 */
export function pageMeta(title: string, description: string, opts: { absolute?: boolean } = {}): Metadata {
  const fullTitle = opts.absolute ? title : `${title} — ${SITE.name}`;
  return {
    title: { absolute: fullTitle },
    description,
    openGraph: {
      type: 'website',
      siteName: SITE.name,
      title: fullTitle,
      description,
      images: ['/assets/logo-full.png'],
    },
  };
}
