/* Client reviews shown on the Home page ("05 Testimonials").

   Rules (Google's terms + Australian Consumer Law / ACCC):
   - Copy each review WORD FOR WORD from Nowaki's Google Business Profile. Don't edit or shorten it.
   - Only add a review once the reviewer has said yes to it being on the website.
   - First name only, no photos.
   - The section is labelled as *selected* reviews, so it never implies these are all of them.

   While REVIEWS is empty, the Home page shows "what every booking includes" instead of quotes.
   The two links come from Seigo's Google Business Profile; a link left as '' is simply not shown. */

export type Review = {
  /** The review text, exactly as written on Google (no quote marks). */
  text: string;
  /** Reviewer's first name. */
  name: string;
  /** Star rating, 1–5. */
  stars: 1 | 2 | 3 | 4 | 5;
  /** e.g. 'Wedding', 'Corporate event', 'Sport'. */
  event: string;
  /** Month the review was posted, e.g. 'Nov 2026'. */
  month: string;
};

export const REVIEWS: Review[] = [];

/** "Read all our reviews on Google": the profile's reviews link (Google Maps / search). */
export const GOOGLE_REVIEWS_URL = '';

/** "Leave us a review": the "Ask for reviews" share link from the Business Profile (g.page/r/…/review). */
export const GOOGLE_LEAVE_REVIEW_URL = '';
