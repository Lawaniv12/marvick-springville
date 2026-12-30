// Beyond The Diagnosis price, for DISPLAY only.
// The amount actually charged is set on the server (supabase/functions/_shared/pricing.ts): the
// create-book-order function stores it on a pending order and Paystack is initialised for that amount.
// Keep the two in step when the price changes.

/** ₦5,000, in kobo. */
export const BOOK_PRICE_KOBO = 500_000;

/** Shown near the buy buttons, in checkout, on the success screen and in the buyer's email. */
export const GIVE_ONE_MESSAGE = 'Buy one, give one. Your ₦5,000 also funds a free copy for a patient.';

export function formatNaira(kobo: number): string {
  return `₦${Math.round(kobo / 100).toLocaleString('en-NG')}`;
}
