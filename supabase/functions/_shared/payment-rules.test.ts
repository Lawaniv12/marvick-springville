// deno test supabase/functions/_shared
import { assertEquals } from 'jsr:@std/assert@1';
import { decidePayment, parseCutover } from './payment-rules.ts';

const CUTOVER = Date.parse('2027-01-05T00:00:00+01:00');
const DAY = 24 * 60 * 60 * 1000;
const legacyRef = 'BOOK-BTD-1767500000000-AB12CD';

function payment(overrides: Partial<Parameters<typeof decidePayment>[0]['payment']> = {}) {
  return { reference: 'BOOK-BTD-1767700000000-K3M9QX2T7P', amount: 500000, currency: 'NGN', createdAtMs: CUTOVER + DAY, metadata: {}, ...overrides };
}

const decide = (overrides: Partial<Parameters<typeof decidePayment>[0]> = {}) =>
  decidePayment({ payment: payment(), checkout: { expected_amount_kobo: 500000, currency: 'NGN' }, existingOrderKind: null, cutoverAtMs: CUTOVER, nowMs: CUTOVER + DAY, ...overrides });

Deno.test('correct amount against the stored order is fulfilled as a standard order', () => {
  assertEquals(decide(), { ok: true, kind: 'standard', alreadyFulfilled: false });
});

Deno.test('wrong amount or currency against the stored order is rejected', () => {
  assertEquals(decide({ payment: payment({ amount: 499999 }) }), { ok: false, reason: 'amount_mismatch' });
  assertEquals(decide({ payment: payment({ amount: 1250000 }) }), { ok: false, reason: 'amount_mismatch' });
  assertEquals(decide({ payment: payment({ currency: 'USD' }) }), { ok: false, reason: 'currency_mismatch' });
});

Deno.test('the stored amount wins over the current price (an old ₦12,500 pending order still succeeds)', () => {
  const result = decide({ payment: payment({ amount: 1250000 }), checkout: { expected_amount_kobo: 1250000, currency: 'NGN' } });
  assertEquals(result, { ok: true, kind: 'standard', alreadyFulfilled: false });
});

Deno.test('an already fulfilled reference is re-sent, never fulfilled twice', () => {
  assertEquals(decide({ existingOrderKind: 'standard' }), { ok: true, kind: 'standard', alreadyFulfilled: true });
  assertEquals(decide({ checkout: null, existingOrderKind: 'legacy' }), { ok: true, kind: 'legacy', alreadyFulfilled: true });
});

Deno.test('legacy: a ₦12,500 browser checkout created before cutover is accepted within 7 days', () => {
  const p = payment({ reference: legacyRef, amount: 1250000, createdAtMs: CUTOVER - 60_000 });
  assertEquals(decide({ payment: p, checkout: null }), { ok: true, kind: 'legacy', alreadyFulfilled: false });
  // Matching by metadata instead of reference format.
  const byMetadata = payment({
    reference: 'BOOK-BTD-other-format-1',
    amount: 1250000,
    createdAtMs: CUTOVER - 60_000,
    metadata: { custom_fields: [{ variable_name: 'payment_type', value: 'Book Purchase' }] },
  });
  assertEquals(decide({ payment: byMetadata, checkout: null }), { ok: true, kind: 'legacy', alreadyFulfilled: false });
});

Deno.test('legacy: every rule must hold, otherwise the payment goes to review', () => {
  const base = { reference: legacyRef, amount: 1250000, createdAtMs: CUTOVER - 60_000 };
  const cases: Array<[Partial<ReturnType<typeof payment>>, Partial<Parameters<typeof decidePayment>[0]>, string]> = [
    [{}, { cutoverAtMs: null }, 'no_stored_order'],
    [{}, { nowMs: CUTOVER + 7 * DAY + 1 }, 'no_stored_order_after_legacy_window'],
    [{ amount: 500000 }, {}, 'legacy_amount_mismatch'],
    [{ amount: 1250001 }, {}, 'legacy_amount_mismatch'],
    [{ currency: 'GHS' }, {}, 'legacy_currency_mismatch'],
    [{ createdAtMs: CUTOVER }, {}, 'legacy_created_after_cutover'],
    [{ createdAtMs: null }, {}, 'legacy_created_after_cutover'],
    [{ reference: 'BOOK-BTD-something-else' }, {}, 'legacy_not_book_checkout'],
    [{ reference: 'MS-1767500000000-AB12CD' }, {}, 'not_a_book_reference'],
  ];
  for (const [p, extra, reason] of cases) {
    assertEquals(decide({ payment: payment({ ...base, ...p }), checkout: null, ...extra }), { ok: false, reason });
  }
});

Deno.test('cutover must be a full timestamp with a time zone', () => {
  assertEquals(parseCutover('2027-01-05T00:00:00+01:00'), CUTOVER);
  assertEquals(parseCutover('2027-01-04T23:00:00Z'), CUTOVER);
  assertEquals(parseCutover('2027-01-05'), null);
  assertEquals(parseCutover(''), null);
  assertEquals(parseCutover(undefined), null);
});
