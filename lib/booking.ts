import type { PackageId } from './packages';

/**
 * Online booking through Cal.com: each package card's "Book here" button opens that package's
 * Cal.com calendar in a pop-up (components/BookButton.tsx), next to its "Enquire now" button.
 *
 * CAL_LINK is the Cal.com username, i.e. what comes after https://cal.com/.
 * While this is '', booking is switched off: the package cards show only their
 * "Enquire now" buttons.
 */
export const CAL_LINK: string = 'nowaki-visuals-booking';

export const BOOKING_ENABLED = CAL_LINK !== '';

/** Cal.com event slug (https://cal.com/<CAL_LINK>/<slug>) opened by each package card's "Book here" button. */
export const PACKAGE_EVENTS: Record<PackageId, string> = {
  'event-story': 'event-story', // 2, 3 or 4 hours
  'event-essentials': 'event-essentials', // 2 hours
  custom: 'consult', // free 15-minute call: custom jobs need a quote first
};

/** Full Cal.com link for an event slug, or null while booking is switched off. */
export function calLinkFor(event: string): string | null {
  return BOOKING_ENABLED ? `${CAL_LINK}/${event}` : null;
}
