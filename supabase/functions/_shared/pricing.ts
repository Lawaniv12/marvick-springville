// The price of Beyond The Diagnosis, set on the server. The browser never decides what is charged:
// create-book-order stores this amount on a pending order, and the payment is checked against that
// stored amount, not against whatever the price is later.
// The site shows the same number from src/app/core/config/book-pricing.ts (display only).

export const BOOK_PRICE_KOBO = 500_000; // ₦5,000
export const BOOK_CURRENCY = 'NGN';

// Before the price change, checkout ran in the browser at ₦12,500 with no stored order. Payments started
// then are accepted only through the narrow legacy path in payment-rules.ts, for 7 days after cutover.
export const LEGACY_PRICE_KOBO = 1_250_000; // ₦12,500
export const LEGACY_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export const BOOK_REFERENCE_PREFIX = 'BOOK-BTD';
