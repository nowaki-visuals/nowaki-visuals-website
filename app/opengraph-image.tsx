import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { OG_IMAGE, SITE, TAGLINE } from '@/lib/site';

// Default share image (Open Graph + Twitter) for every page: a typographic card in the site's own look.
// Generated once at build time. Colours are the tokens from app/site.css; fonts are the site's
// Inter 600 and JetBrains Mono, kept as .ttf in lib/og/ because ImageResponse can't read woff2.
// No photos on purpose: the photos in public/assets/photos/preview are stock stand-ins.

export const alt = OG_IMAGE.alt;
export const size = { width: OG_IMAGE.width, height: OG_IMAGE.height };
export const contentType = 'image/png';

const C = { bg: '#F7F7F5', surface: '#ECECEA', fg: '#141414', muted: '#5C5C5C', dim: '#7A7A78', line: '#DCDCD9' };

const root = process.cwd();
const [inter, mono, mark, word] = await Promise.all([
  readFile(join(root, 'lib/og/Inter-SemiBold.ttf')),
  readFile(join(root, 'lib/og/JetBrainsMono-Regular.ttf')),
  readFile(join(root, 'public/assets/logo-mark.png'), 'base64'),
  readFile(join(root, 'public/assets/logo-wordmark.png'), 'base64'),
]);
const markSrc = `data:image/png;base64,${mark}`;
const wordSrc = `data:image/png;base64,${word}`;

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: C.bg, color: C.fg, fontFamily: 'Inter' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 72px' }}>
          {/* logo, as in the nav: mark + wordmark (564x625 and 554x106 source images) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={markSrc} width={52} height={58} alt="" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={wordSrc} width={167} height={32} alt="" />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 92, lineHeight: 1.1, letterSpacing: '-0.02em' }}>Identity in Focus.</div>
            <div style={{ marginTop: 28, fontSize: 26, lineHeight: 1.35, color: C.muted, whiteSpace: 'nowrap' }}>{TAGLINE}</div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontFamily: 'JetBrains Mono', fontSize: 22, color: C.dim, letterSpacing: '0.04em' }}>
            <div style={{ width: 64, height: 1, background: C.dim }} />
            {SITE.url.replace('https://', '')}
          </div>
        </div>

        {/* right panel: the mark large, on the site's surface grey */}
        <div style={{ width: 340, display: 'flex', alignItems: 'center', justifyContent: 'center', background: C.surface, borderLeft: `1px solid ${C.line}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={markSrc} width={208} height={230} alt="" />
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Inter', data: inter, style: 'normal', weight: 600 },
        { name: 'JetBrains Mono', data: mono, style: 'normal', weight: 400 },
      ],
    },
  );
}
