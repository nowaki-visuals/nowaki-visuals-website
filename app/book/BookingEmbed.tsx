'use client';

import Cal, { getCalApi } from '@calcom/embed-react';
import { useEffect } from 'react';

const NS = 'book';

// The calendar renders inside a Cal.com iframe, so it can't read app/site.css. These mirror its tokens.
const TOKENS = {
  bg: '#F7F7F5', // --bg
  surface: '#ECECEA', // --surface
  surface2: '#E4E4E2', // --surface-2
  fg: '#141414', // --fg
  muted: '#5C5C5C', // --muted
  line: '#DCDCD9', // --line
};

/** Cal.com inline booking calendar (month view, light theme, site colours). */
export default function BookingEmbed({ calLink }: { calLink: string }) {
  useEffect(() => {
    (async () => {
      const cal = await getCalApi({ namespace: NS });
      cal('ui', {
        theme: 'light',
        layout: 'month_view',
        hideEventTypeDetails: false,
        // cal-brand is the brand colour (selected day, buttons), set to the site's foreground colour.
        cssVarsPerTheme: {
          light: {
            'cal-brand': TOKENS.fg,
            'cal-bg': TOKENS.bg,
            'cal-bg-muted': TOKENS.surface,
            'cal-bg-subtle': TOKENS.surface,
            'cal-bg-emphasis': TOKENS.surface2,
            'cal-text': TOKENS.fg,
            'cal-text-emphasis': TOKENS.fg,
            'cal-text-subtle': TOKENS.muted,
            'cal-text-muted': TOKENS.muted,
            'cal-border': TOKENS.line,
            'cal-border-subtle': TOKENS.line,
          },
          // Required by the type; the page always asks for the light theme.
          dark: { 'cal-brand': '#FFFFFF' },
        },
      });
    })();
  }, []);

  return (
    <div className="cal">
      <Cal
        namespace={NS}
        calLink={calLink}
        config={{ layout: 'month_view', theme: 'light' }}
        style={{ width: '100%', height: '100%', overflow: 'auto' }}
      />
    </div>
  );
}
