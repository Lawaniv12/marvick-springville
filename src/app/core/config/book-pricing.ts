// Beyond The Diagnosis pricing: the single source of truth for every price, saving and countdown on the site.
// Keep these values in sync with supabase/functions/_shared/book.ts (the server checks every payment).

export const BOOK_OFFER = {
  /** Pre-launch price in kobo (₦7,500). */
  launchPriceKobo: 750_000,
  /** Regular price in kobo (₦12,500). */
  regularPriceKobo: 1_250_000,
  /** The pre-launch offer ends at 14 December 2026, 00:00 Lagos time (WAT, UTC+1). Same moment for every visitor. */
  endsAt: Date.parse('2026-12-14T00:00:00+01:00'),
  /** How the end date is written in copy ("Back to ₦12,500 on 14 December"). */
  endsLabel: '14 December',
  currency: 'NGN',
} as const;

/** Kept for existing imports. */
export const BOOK_LAUNCH_AT = BOOK_OFFER.endsAt;
export const BOOK_PRELAUNCH_PRICE_KOBO = BOOK_OFFER.launchPriceKobo;
export const BOOK_PRICE_KOBO = BOOK_OFFER.regularPriceKobo;

export function isOfferActiveAt(timeMs: number): boolean {
  return timeMs < BOOK_OFFER.endsAt;
}

export function bookPriceKoboAt(timeMs: number): number {
  return isOfferActiveAt(timeMs) ? BOOK_OFFER.launchPriceKobo : BOOK_OFFER.regularPriceKobo;
}

export function formatNaira(kobo: number): string {
  return `₦${Math.round(kobo / 100).toLocaleString('en-NG')}`;
}
