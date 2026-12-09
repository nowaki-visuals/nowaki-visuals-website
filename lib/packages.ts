/* Packages (source: Service Agreement, clause 3.1A Fixed Packages).
   Order: Event Story → Event Essentials → Custom. Event Story = Most popular.
   Edit prices and inclusions here; they appear on Home and Services, and the
   contact form + enquiry email use the ids and labels below. */

export type PackageId = 'event-story' | 'event-essentials' | 'custom';

export type Package = {
  id: PackageId;
  name: string;
  sub: string;
  /** Display price in AUD without the currency, or null for "On enquiry". */
  price: string | null;
  popular?: boolean;
  items: string[];
  note?: string;
};

export const PACKAGES: Package[] = [
  {
    id: 'event-story',
    name: 'Event Story',
    sub: 'Photography + short-form video',
    price: '1,490',
    popular: true,
    items: [
      'Edited event photographs (approx. 40–60)',
      'One short-form highlight video (typically 30–45 seconds)',
      'One video revision round included',
      '15 edited preview photos — by the next business day',
      'Full photo gallery in 4 business days · video first cut in 6',
      'Private online gallery (90-day download access)',
      'Use on your website, organic social & internal comms',
    ],
    note: 'Coverage duration agreed in your quote. One operator alternates between photo and video.',
  },
  {
    id: 'event-essentials',
    name: 'Event Essentials',
    sub: 'Photography · up to 2 hours',
    price: '590',
    items: [
      'Up to 2 hours of on-site coverage',
      'Edited event photographs (approx. 30–50)',
      '15 edited preview photos — by the next business day',
      'Full photo gallery in 4 business days',
      'Private online gallery (90-day download access)',
      'Use on your website, organic social & internal comms',
    ],
    note: 'Video not included.',
  },
  {
    id: 'custom',
    name: 'Custom',
    sub: 'Weddings, private events & tailored coverage',
    price: null,
    items: [
      'Photography and / or videography by the hour',
      'Second shooter for simultaneous angles',
      'Rush delivery',
      'High-resolution formats',
      'Longer edits & additional exports',
    ],
  },
];
