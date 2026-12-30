/**
 * Online booking through Cal.com (shown on /book, and as a link on /contact).
 *
 * The Cal.com account will be created with the business email. Once it exists, put its
 * booking link here: the username (e.g. 'nowaki-visuals') or username/event (e.g.
 * 'nowaki-visuals/consultation'), i.e. whatever comes after https://cal.com/.
 * While this is '', booking is switched off: /book is a 404 and nothing links to it.
 */
export const CAL_LINK: string = 'nowaki-visuals-booking';

export const BOOKING_ENABLED = CAL_LINK !== '';
