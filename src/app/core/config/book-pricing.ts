// Beyond The Diagnosis pricing.
// Keep these values in sync with supabase/functions/_shared/book.ts (the server checks every payment).

/** Launch moment: 14 December 2026, 00:00 Lagos time (WAT, UTC+1). */
export const BOOK_LAUNCH_AT = Date.parse('2026-12-14T00:00:00+01:00');

/** Pre-launch price in kobo (₦7,500). */
export const BOOK_PRELAUNCH_PRICE_KOBO = 750_000;

/** Regular price in kobo (₦12,500). */
export const BOOK_PRICE_KOBO = 1_250_000;

export function bookPriceKoboAt(timeMs: number): number {
  return timeMs < BOOK_LAUNCH_AT ? BOOK_PRELAUNCH_PRICE_KOBO : BOOK_PRICE_KOBO;
}

export function formatNaira(kobo: number): string {
  return `₦${Math.round(kobo / 100).toLocaleString('en-NG')}`;
}
