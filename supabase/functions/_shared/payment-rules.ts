// Decides whether a payment Paystack has confirmed may be fulfilled. Pure logic, no I/O (see payment-rules.test.ts).

import { BOOK_CURRENCY, BOOK_REFERENCE_PREFIX, LEGACY_PRICE_KOBO, LEGACY_WINDOW_MS } from './pricing.ts';

export interface VerifiedPayment {
  reference: string;
  amount: number;
  currency: string;
  /** Paystack's own creation time for the transaction, if it gave one. */
  createdAtMs: number | null;
  metadata: unknown;
}

export interface StoredCheckout {
  expected_amount_kobo: number;
  currency: string;
}

export type OrderKind = 'standard' | 'legacy';

export type PaymentDecision =
  | { ok: true; kind: OrderKind; alreadyFulfilled: boolean }
  | { ok: false; reason: string };

// The browser checkout before the price change made references like BOOK-BTD-1765400000000-AB12CD
// and sent a "Payment Type: Book Purchase" custom field.
const LEGACY_REFERENCE = /^BOOK-BTD-\d{13}-[A-Z0-9]{1,8}$/;

function legacyMetadataMatches(metadata: unknown): boolean {
  if (!metadata || typeof metadata !== 'object') return false;
  const fields = (metadata as { custom_fields?: Array<{ variable_name?: string; value?: unknown }> }).custom_fields;
  return Array.isArray(fields) && fields.some(f => f?.variable_name === 'payment_type' && f?.value === 'Book Purchase');
}

export function decidePayment(input: {
  payment: VerifiedPayment;
  checkout: StoredCheckout | null;
  /** The kind of the existing order, if this reference was already fulfilled. */
  existingOrderKind: OrderKind | null;
  /** When the ₦5,000 price went live (BOOK_PRICE_CUTOVER_AT). Null disables the legacy path. */
  cutoverAtMs: number | null;
  nowMs: number;
}): PaymentDecision {
  const { payment, checkout, existingOrderKind, cutoverAtMs, nowMs } = input;

  if (!payment.reference.startsWith(`${BOOK_REFERENCE_PREFIX}-`)) {
    return { ok: false, reason: 'not_a_book_reference' };
  }

  // Already fulfilled: re-send the same order (idempotent). Never creates a second order or copy.
  if (existingOrderKind) {
    return { ok: true, kind: existingOrderKind, alreadyFulfilled: true };
  }

  if (checkout) {
    if (payment.currency !== checkout.currency) return { ok: false, reason: 'currency_mismatch' };
    if (payment.amount !== checkout.expected_amount_kobo) return { ok: false, reason: 'amount_mismatch' };
    return { ok: true, kind: 'standard', alreadyFulfilled: false };
  }

  // No stored order: only a checkout started at the old price, before cutover, within 7 days of it.
  if (cutoverAtMs == null) return { ok: false, reason: 'no_stored_order' };
  if (nowMs > cutoverAtMs + LEGACY_WINDOW_MS) return { ok: false, reason: 'no_stored_order_after_legacy_window' };
  if (payment.currency !== BOOK_CURRENCY) return { ok: false, reason: 'legacy_currency_mismatch' };
  if (payment.amount !== LEGACY_PRICE_KOBO) return { ok: false, reason: 'legacy_amount_mismatch' };
  if (payment.createdAtMs == null || payment.createdAtMs >= cutoverAtMs) return { ok: false, reason: 'legacy_created_after_cutover' };
  if (!LEGACY_REFERENCE.test(payment.reference) && !legacyMetadataMatches(payment.metadata)) {
    return { ok: false, reason: 'legacy_not_book_checkout' };
  }
  return { ok: true, kind: 'legacy', alreadyFulfilled: false };
}

/** Parses BOOK_PRICE_CUTOVER_AT (ISO 8601 with a time zone). Returns null when unset or invalid. */
export function parseCutover(value: string | undefined | null): number | null {
  if (!value || !/[zZ]|[+-]\d{2}:?\d{2}$/.test(value.trim())) return null;
  const ms = Date.parse(value.trim());
  return Number.isFinite(ms) ? ms : null;
}
