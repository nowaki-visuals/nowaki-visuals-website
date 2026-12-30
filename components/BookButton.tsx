'use client';

import { getCalApi } from '@calcom/embed-react';
import { useEffect, type ReactNode } from 'react';
import { pageName, track } from '@/lib/analytics';

// The calendar renders inside a Cal.com iframe, so it can't read app/site.css. These mirror its tokens.
const TOKENS = {
  bg: '#F7F7F5', // --bg
  surface: '#ECECEA', // --surface
  surface2: '#E4E4E2', // --surface-2
  fg: '#141414', // --fg
  muted: '#5C5C5C', // --muted
  line: '#DCDCD9', // --line
};

// Passed to Cal.com as data-cal-config: open straight into the event's month-view calendar.
const CONFIG = JSON.stringify({ layout: 'month_view', theme: 'light' });

/** One Cal.com namespace per event, so each pop-up keeps its own iframe and UI settings. */
const namespaceFor = (calLink: string) => `nv-${calLink.split('/').pop()}`;

/** Events with more than one duration (Event Story: 2/3/4 h) keep Cal's details column, which holds the duration picker. */
const KEEP_DETAILS = new Set<string>(['event-story']);

// Loads Cal.com's embed script once per page view (first call injects it), and styles each namespace once.
const ready = new Map<string, Promise<Awaited<ReturnType<typeof getCalApi>>>>();
function calFor(calLink: string) {
  const ns = namespaceFor(calLink);
  let p = ready.get(ns);
  if (!p) {
    p = getCalApi({ namespace: ns }).then((cal) => {
      cal('ui', {
        theme: 'light',
        layout: 'month_view',
        hideEventTypeDetails: !KEEP_DETAILS.has(calLink.split('/').pop() || ''),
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
          // Required by the type; the pop-up always uses the light theme.
          dark: { 'cal-brand': '#FFFFFF' },
        },
      });
      return cal;
    });
    ready.set(ns, p);
  }
  return p;
}

/** Cal.com's embed script sets window.Cal.fingerprint once it has run (before that, Cal only queues calls). */
const calScriptRan = () => Boolean((window as { Cal?: { fingerprint?: string } }).Cal?.fingerprint);

type Props = {
  /** Full Cal.com link, e.g. 'nowaki-visuals-booking/event-story' (see calLinkFor in lib/booking.ts). */
  calLink: string;
  className?: string;
  /** Package id, for the analytics event. */
  source: string;
  children: ReactNode;
};

/**
 * Button that opens a Cal.com event's calendar in a pop-up (Cal's element-click embed).
 * The embed script loads once, when the browser is idle after the first button mounts, so
 * pages without a button never load it. Cal.com handles clicks through the data-cal-*
 * attributes; a click before its script has arrived is queued and opens once it loads.
 */
export default function BookButton({ calLink, className, source, children }: Props) {
  useEffect(() => {
    const load = () => void calFor(calLink);
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(load, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(load, 1);
    return () => clearTimeout(t);
  }, [calLink]);

  return (
    <button
      type="button"
      className={className}
      data-cal-link={calLink}
      data-cal-namespace={namespaceFor(calLink)}
      data-cal-config={CONFIG}
      onClick={() => {
        track({ event: 'book_click', package: source, source_page: pageName(window.location.pathname) });
        // Once Cal's script has run it opens the pop-up from the data-cal-* attributes itself.
        if (!calScriptRan()) {
          calFor(calLink).then((cal) => cal('modal', { calLink, config: JSON.parse(CONFIG) }));
        }
      }}
    >
      {children}
    </button>
  );
}
