// deno test supabase/functions/_shared
// Runs the full delivery, refund and redemption flows against an in-memory store that mirrors the SQL
// functions' rules. The SQL itself is tested in supabase/tests/give-one.db.test.mjs.

import { assert, assertEquals, assertRejects, assertStringIncludes } from 'jsr:@std/assert@1';
import {
  type BookDeps,
  type BookStore,
  CODE_REJECTED_MESSAGE,
  deliverBookOrder,
  DeliveryError,
  type PaystackTransaction,
  redeemPatientCode,
  refundBookOrder,
  REVIEW_MESSAGE,
} from './book.ts';
import { BOOK_ATTACHMENT_NAME, BOOK_EMAIL_SUBJECT, GUIDE_ATTACHMENT_NAME, type OutgoingEmail } from './mailer.ts';
import { GIVE_ONE_MESSAGE } from './emails.ts';

const CUTOVER = Date.parse('2027-01-05T00:00:00+01:00');
const NOW = CUTOVER + 60 * 60 * 1000;
const REF = 'BOOK-BTD-1767600000000-K3M9QX2T7P';

class FakeWorld {
  checkouts = new Map<string, { expected_amount_kobo: number; currency: string }>();
  orders = new Map<string, { order_kind: 'standard' | 'legacy'; emailed_at: string | null; refunded: boolean }>();
  copies: Array<{ source_ref: string; status: string }> = [];
  flags: Array<{ reference: string; reason: string }> = [];
  codes = new Map<string, { status: string; copy: number; email: string | null; emailHash: string | null; sent: boolean; claimed: boolean }>();
  emails: OutgoingEmail[] = [];
  failEmails = 0;
  transactions = new Map<string, PaystackTransaction>();

  store(): BookStore {
    return {
      getCheckout: async ref => this.checkouts.get(ref) ?? null,
      getOrder: async ref => {
        const o = this.orders.get(ref);
        return o ? { order_kind: o.order_kind, emailed_at: o.emailed_at } : null;
      },
      resolveAffiliate: async () => ({ code: null, commissionKobo: null, needsReview: false }),
      recordPayment: async o => {
        if (this.orders.has(o.reference)) return { is_new: false, donated: false };
        this.orders.set(o.reference, { order_kind: o.kind, emailed_at: null, refunded: false });
        if (o.kind === 'standard') this.copies.push({ source_ref: o.reference, status: 'available' });
        return { is_new: true, donated: o.kind === 'standard' };
      },
      flagPayment: async f => void this.flags.push({ reference: f.reference, reason: f.reason }),
      claimOrderEmail: async ref => {
        const o = this.orders.get(ref);
        if (!o || o.emailed_at) return false;
        o.emailed_at = 'now';
        return true;
      },
      releaseOrderEmail: async ref => void (this.orders.get(ref)!.emailed_at = null),
      refund: async ref => {
        const o = this.orders.get(ref);
        if (!o) return 'unknown_order';
        o.refunded = true;
        const copy = this.copies.find(c => c.source_ref === ref);
        if (copy?.status === 'available') {
          copy.status = 'withdrawn';
          return 'withdrawn';
        }
        return copy ? `kept_${copy.status}` : 'no_copy';
      },
      redeemBegin: async (code, email) => {
        const c = this.codes.get(code);
        const normalized = email.trim().toLowerCase();
        if (c?.status === 'issued') {
          c.status = 'redeeming';
          c.email = normalized;
          c.emailHash = normalized;
          this.copies[c.copy].status = 'redeemed';
          return { result: 'ok', code_id: code };
        }
        if (c?.status === 'redeeming' && !c.sent && c.emailHash === normalized) return { result: 'retry', code_id: code };
        return { result: 'rejected', code_id: null };
      },
      deliveryClaim: async id => {
        const c = this.codes.get(id)!;
        if (c.sent || c.claimed || !c.email) return null;
        c.claimed = true;
        return c.email;
      },
      deliveryDone: async (id, sent) => {
        const c = this.codes.get(id)!;
        c.claimed = false;
        if (sent) {
          c.sent = true;
          c.status = 'redeemed';
          c.email = null;
          c.emailHash = null;
        }
      },
    };
  }

  deps(): BookDeps {
    return {
      env: { siteUrl: 'https://example.test', bookFilePath: 'book.pdf', guideFilePath: 'guide.pdf', cutoverAtMs: CUTOVER },
      store: this.store(),
      files: {
        signedUrl: async (path, ttl, name) => `https://files.test/${path}?ttl=${ttl}&name=${name}`,
        download: async () => new Uint8Array([37, 80, 68, 70]),
      },
      verifyPayment: async ref => this.transactions.get(ref) ?? null,
      sendEmail: async email => {
        if (this.failEmails > 0) {
          this.failEmails--;
          return false;
        }
        this.emails.push(email);
        return true;
      },
      now: () => NOW,
    };
  }

  pay(reference: string, amount: number, extra: Partial<PaystackTransaction> = {}) {
    this.transactions.set(reference, {
      status: 'success',
      reference,
      amount,
      currency: 'NGN',
      created_at: new Date(NOW - 60_000).toISOString(),
      paid_at: new Date(NOW).toISOString(),
      customer: { email: 'Buyer@Example.com' },
      metadata: { custom_fields: [{ variable_name: 'customer_name', value: 'Ada Obi' }] },
      ...extra,
    });
  }

  issueCode(code: string) {
    const index = this.copies.findIndex(c => c.status === 'available');
    if (index < 0) throw new Error('pool empty');
    this.copies[index].status = 'reserved';
    this.codes.set(code, { status: 'issued', copy: index, email: null, emailHash: null, sent: false, claimed: false });
  }
}

Deno.test('correct amount: order recorded, one copy donated, neutral email with the give-one line', async () => {
  const w = new FakeWorld();
  w.checkouts.set(REF, { expected_amount_kobo: 500000, currency: 'NGN' });
  w.pay(REF, 500000);
  const result = await deliverBookOrder(REF, w.deps());
  assertEquals(result.emailed, true);
  assertEquals(result.giveOne, true);
  assertEquals(w.copies.length, 1);
  assertEquals(w.emails.length, 1);
  const email = w.emails[0];
  assertEquals(email.to, 'buyer@example.com');
  assertEquals(email.subject, BOOK_EMAIL_SUBJECT);
  assertEquals(email.attachments?.map(a => a.filename), [BOOK_ATTACHMENT_NAME, GUIDE_ATTACHMENT_NAME]);
  assertStringIncludes(email.html, GIVE_ONE_MESSAGE);
  for (const text of [email.subject, ...(email.attachments ?? []).map(a => a.filename), result.downloadUrl]) {
    assert(!/hiv|beyond|diagnosis/i.test(text), `"${text}" must not name HIV or the book`);
  }
});

Deno.test('wrong amount: not fulfilled, flagged for review', async () => {
  const w = new FakeWorld();
  w.checkouts.set(REF, { expected_amount_kobo: 500000, currency: 'NGN' });
  w.pay(REF, 100000);
  const err = await assertRejects(() => deliverBookOrder(REF, w.deps()), DeliveryError);
  assertEquals((err as DeliveryError).message, REVIEW_MESSAGE);
  assertEquals(w.flags, [{ reference: REF, reason: 'amount_mismatch' }]);
  assertEquals(w.orders.size, 0);
  assertEquals(w.copies.length, 0);
  assertEquals(w.emails.length, 0);
});

Deno.test('payment not successful at Paystack: nothing happens', async () => {
  const w = new FakeWorld();
  w.checkouts.set(REF, { expected_amount_kobo: 500000, currency: 'NGN' });
  w.pay(REF, 500000, { status: 'abandoned' });
  await assertRejects(() => deliverBookOrder(REF, w.deps()), DeliveryError, 'could not confirm');
  assertEquals(w.flags.length + w.orders.size + w.emails.length, 0);
});

Deno.test('old-price pending order (legacy, no stored order) is fulfilled without a donated copy', async () => {
  const w = new FakeWorld();
  const legacy = 'BOOK-BTD-1767500000000-AB12CD';
  w.pay(legacy, 1250000, { created_at: new Date(CUTOVER - 5 * 60_000).toISOString() });
  const result = await deliverBookOrder(legacy, w.deps());
  assertEquals(result.giveOne, false);
  assertEquals(w.orders.get(legacy)?.order_kind, 'legacy');
  assertEquals(w.copies.length, 0);
  assert(!w.emails[0].html.includes(GIVE_ONE_MESSAGE), 'legacy buyers did not fund a copy');
});

Deno.test('payment without a stored order created after cutover goes to review', async () => {
  const w = new FakeWorld();
  w.pay(REF, 500000);
  await assertRejects(() => deliverBookOrder(REF, w.deps()), DeliveryError, 'could not match');
  assertEquals(w.flags[0].reason, 'legacy_amount_mismatch');
});

Deno.test('duplicate webhook (and browser + webhook): one order, one copy, one email', async () => {
  const w = new FakeWorld();
  w.checkouts.set(REF, { expected_amount_kobo: 500000, currency: 'NGN' });
  w.pay(REF, 500000);
  const deps = w.deps();
  await Promise.all([deliverBookOrder(REF, deps), deliverBookOrder(REF, deps)]);
  await deliverBookOrder(REF, deps);
  assertEquals(w.orders.size, 1);
  assertEquals(w.copies.length, 1);
  assertEquals(w.emails.length, 1);
});

Deno.test('email failure: released for retry, sent once on the next attempt, still one copy', async () => {
  const w = new FakeWorld();
  w.checkouts.set(REF, { expected_amount_kobo: 500000, currency: 'NGN' });
  w.pay(REF, 500000);
  w.failEmails = 1;
  assertEquals((await deliverBookOrder(REF, w.deps())).emailed, false);
  assertEquals(w.orders.get(REF)?.emailed_at, null);
  assertEquals((await deliverBookOrder(REF, w.deps())).emailed, true);
  assertEquals(w.emails.length, 1);
  assertEquals(w.copies.length, 1);
});

Deno.test('refund withdraws the unused copy; a reserved copy stays with the patient', async () => {
  const w = new FakeWorld();
  for (const ref of [REF, 'BOOK-BTD-1767600000001-SECOND0001']) {
    w.checkouts.set(ref, { expected_amount_kobo: 500000, currency: 'NGN' });
    w.pay(ref, 500000);
    await deliverBookOrder(ref, w.deps());
  }
  assertEquals(await refundBookOrder(REF, w.deps()), 'withdrawn');
  w.issueCode('CODE0002');
  assertEquals(await refundBookOrder('BOOK-BTD-1767600000001-SECOND0001', w.deps()), 'kept_reserved');
  assertEquals(await refundBookOrder('MS-123456789', w.deps()), 'ignored');
});

Deno.test('redeem: valid code delivers with 1-hour on-screen links and a neutral email', async () => {
  const w = new FakeWorld();
  w.copies.push({ source_ref: 'sponsor', status: 'available' });
  w.issueCode('CODE0001');
  const outcome = await redeemPatientCode({ code: 'CODE0001', email: 'p@example.com', clientKey: 'ip' }, w.deps());
  assertEquals(outcome.status, 'ok');
  if (outcome.status !== 'ok') return;
  assertEquals(outcome.emailed, true);
  assertEquals(outcome.expiresInSeconds, 3600);
  assertStringIncludes(outcome.downloadUrl, 'ttl=3600');
  assertEquals(w.emails[0].subject, BOOK_EMAIL_SUBJECT);
  assert(!w.emails[0].html.includes(GIVE_ONE_MESSAGE));
  assertEquals(w.codes.get('CODE0001')?.email, null, 'email deleted once sent');
});

Deno.test('redeem: used, invalid and expired codes get the same rejection', async () => {
  const w = new FakeWorld();
  w.copies.push({ source_ref: 'sponsor', status: 'available' });
  w.issueCode('CODE0001');
  await redeemPatientCode({ code: 'CODE0001', email: 'p@example.com', clientKey: 'ip' }, w.deps());
  w.codes.set('EXPIRED1', { status: 'expired', copy: 0, email: null, emailHash: null, sent: false, claimed: false });
  for (const code of ['CODE0001', 'NOPE0000', 'EXPIRED1']) {
    assertEquals(await redeemPatientCode({ code, email: 'q@example.com', clientKey: 'ip' }, w.deps()), { status: 'rejected' });
  }
  assertEquals(CODE_REJECTED_MESSAGE, "This code can't be used. Please ask the person who gave it to you for a new one.");
});

Deno.test('redeem: email failure, then a safe retry with the same code and email uses no second copy', async () => {
  const w = new FakeWorld();
  w.copies.push({ source_ref: 'a', status: 'available' }, { source_ref: 'b', status: 'available' });
  w.issueCode('CODE0001');
  w.failEmails = 1;
  const first = await redeemPatientCode({ code: 'CODE0001', email: 'p@example.com', clientKey: 'ip' }, w.deps());
  assertEquals(first.status === 'ok' && first.emailed, false);
  assertEquals(await redeemPatientCode({ code: 'CODE0001', email: 'other@example.com', clientKey: 'ip' }, w.deps()), { status: 'rejected' });
  const retry = await redeemPatientCode({ code: 'CODE0001', email: 'P@example.com', clientKey: 'ip' }, w.deps());
  assertEquals(retry.status === 'ok' && retry.emailed, true);
  assertEquals(w.emails.length, 1);
  assertEquals(w.copies.filter(c => c.status === 'redeemed').length, 1);
  assertEquals(w.copies.filter(c => c.status === 'available').length, 1);
});

Deno.test('redeem: two simultaneous requests for one code send one email', async () => {
  const w = new FakeWorld();
  w.copies.push({ source_ref: 'a', status: 'available' });
  w.issueCode('CODE0001');
  const deps = w.deps();
  const results = await Promise.all([
    redeemPatientCode({ code: 'CODE0001', email: 'p@example.com', clientKey: 'ip' }, deps),
    redeemPatientCode({ code: 'CODE0001', email: 'x@example.com', clientKey: 'ip' }, deps),
  ]);
  assertEquals(results.filter(r => r.status === 'ok').length, 1);
  assertEquals(w.emails.length, 1);
});
