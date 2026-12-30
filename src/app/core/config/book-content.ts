// Trust content for the Beyond The Diagnosis landing page and footer.
//
// Every value starting with 'TODO' is a placeholder that must be replaced with real, verified content.
// Placeholders are visible in development (`ng serve`) so you can see where they go, but a block that
// still contains a placeholder is hidden in production builds. That way invented quotes or "TODO" text
// can never reach the live site by accident.

import { isDevMode } from '@angular/core';

export interface BookQuote {
  /** Word-for-word from the book. */
  quote: string;
  /** Where it appears, e.g. "From Chapter 4". */
  source: string;
}

export interface Credential {
  label: string;
  value: string;
}

export function isPlaceholder(value: string | null | undefined): boolean {
  return !value || value.trim().startsWith('TODO');
}

/** True when a block may render: always in development, and in production only once it has no placeholders. */
export function canShow(...values: (string | null | undefined)[]): boolean {
  return isDevMode() || values.every(v => !isPlaceholder(v));
}

// The free sample (Chapter Four) at /sample. Its text is copied word for word from the PDF buyers
// receive. Keep this false until Dr. Maryann has approved the final text: until then the page and the
// links to it exist only in development (`ng serve`), and /sample redirects to the home page in production.
export const SAMPLE_CHAPTER_PUBLISHED = false;

export function sampleChapterVisible(): boolean {
  return SAMPLE_CHAPTER_PUBLISHED || isDevMode();
}

// "From the pages": real lines from Beyond The Diagnosis, copied word for word from the manuscript
// (private/beyond-the-diagnosis.pdf). Keep them exact. When real reader feedback arrives (with permission,
// attributed by initials and city only, e.g. "A.O., Lagos"), it can replace or join these.
export const BOOK_QUOTES: BookQuote[] = [
  {
    quote: 'I want to tell you something right now, before we go any further: your life is not over.',
    source: 'From Chapter 4',
  },
  {
    quote: 'You do not owe the world your private medical history in order to deserve acceptance.',
    source: 'From Chapter 5',
  },
  {
    quote: '…beyond the diagnosis, beyond the fear, and beyond the stigma, there are human beings whose lives matter. And every one of them deserves dignity.',
    source: 'From the Preface',
  },
];

// Dr. Maryann Lawani's credentials (confirmed by the client).
export const AUTHOR_CREDENTIALS: Credential[] = [
  { label: 'Qualification', value: 'MBBS' },
  { label: 'HIV care', value: '4 years' },
];

// Counted from the Clinic Referral Directory PDF (built from Referrel_directory.xlsx, December 2026).
// Update these if the directory changes (and the same sentence in supabase/functions/_shared/book.ts).
export const CLINIC_DIRECTORY = {
  clinicCount: '829',
  stateCount: '33',
  /** The directory also covers the Federal Capital Territory. */
  includesFct: true,
};

/** "829 clinics across 33 states and the FCT", or '' in production until the numbers are real. */
export function clinicCoverage(): string {
  if (!canShow(CLINIC_DIRECTORY.clinicCount, CLINIC_DIRECTORY.stateCount)) return '';
  return `${CLINIC_DIRECTORY.clinicCount} clinics across ${CLINIC_DIRECTORY.stateCount} states${
    CLINIC_DIRECTORY.includesFct ? ' and the FCT' : ''
  }`;
}

export const SITE_CONTACT = {
  // TODO: Confirm this is the right public contact address (it is the one the checkout already uses).
  email: 'hello@marvicspringville.com',
  // TODO: Add the refund policy page URL (e.g. '/refund-policy'). The link is hidden in production until set.
  refundPolicyUrl: 'TODO',
};

// TODO: Confirm which payment channels are enabled on the Paystack account, and remove any that are not.
export const PAYMENT_METHODS: string[] = ['Paystack', 'Visa', 'Mastercard', 'Verve', 'Bank transfer'];

// TODO: The exact descriptor buyers will see on their bank statement (from Paystack settings),
// so the FAQ can reassure them precisely. Shown in the privacy FAQ once filled in.
export const PAYMENT_DESCRIPTOR = 'TODO';
