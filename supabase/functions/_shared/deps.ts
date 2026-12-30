// Real implementations of BookDeps: Supabase (service role), Storage, Paystack and Resend.

import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import type { AffiliateResult, BookDeps, BookStore, PaystackTransaction } from './book.ts';
import { type ServerEnv, serverEnv } from './env.ts';
import { resendMailer } from './mailer.ts';

const BOOK_BUCKET = 'books';

export function adminClient(env: ServerEnv): SupabaseClient {
  return createClient(env.supabaseUrl, env.serviceKey, { auth: { persistSession: false } });
}

function fail(context: string, error: unknown): never {
  // Database errors here never contain emails or codes (those are only ever passed as RPC parameters).
  console.error(context, (error as { message?: string })?.message ?? error);
  throw new Error(context);
}

/** Works out which affiliate (if any) earned this sale, from the Paystack subaccount the money was split with. */
async function resolveAffiliate(db: SupabaseClient, tx: PaystackTransaction): Promise<AffiliateResult> {
  const subaccountCode = tx.subaccount?.subaccount_code ?? '';
  if (!subaccountCode) return { code: null, commissionKobo: null, needsReview: false };

  const { data } = await db
    .from('affiliates')
    .select('code, commission_percent, active')
    .eq('subaccount_code', subaccountCode)
    .maybeSingle();

  const paidToAffiliate = typeof tx.fees_split?.subaccount === 'number' ? tx.fees_split.subaccount : null;
  if (!data) {
    // Money went to a subaccount that is not a registered affiliate: deliver, but flag for a look.
    return { code: null, commissionKobo: paidToAffiliate, needsReview: true };
  }
  const expected = Math.round(tx.amount * Number(data.commission_percent) / 100);
  const needsReview = !data.active || (paidToAffiliate != null && paidToAffiliate > expected + 100);
  return { code: data.code as string, commissionKobo: paidToAffiliate ?? expected, needsReview };
}

export function supabaseStore(db: SupabaseClient): BookStore {
  return {
    async getCheckout(reference) {
      const { data, error } = await db
        .from('book_checkouts')
        .select('expected_amount_kobo, currency')
        .eq('reference', reference)
        .maybeSingle();
      if (error) fail('Reading the checkout failed', error);
      return data;
    },
    async getOrder(reference) {
      const { data, error } = await db.from('book_orders').select('order_kind, emailed_at').eq('reference', reference).maybeSingle();
      if (error) fail('Reading the order failed', error);
      return data;
    },
    resolveAffiliate: tx => resolveAffiliate(db, tx),
    async recordPayment(o) {
      const { data, error } = await db.rpc('book_record_payment', {
        p_reference: o.reference,
        p_email: o.email,
        p_name: o.name,
        p_phone: o.phone,
        p_amount_kobo: o.amountKobo,
        p_currency: o.currency,
        p_paid_at: o.paidAt,
        p_kind: o.kind,
        p_affiliate_code: o.affiliate.code,
        p_affiliate_commission_kobo: o.affiliate.commissionKobo,
        p_needs_review: o.affiliate.needsReview,
      });
      if (error) fail('Recording the payment failed', error);
      return (data as Array<{ is_new: boolean; donated: boolean }>)[0];
    },
    async flagPayment(f) {
      const { error } = await db.rpc('book_flag_payment', {
        p_reference: f.reference,
        p_reason: f.reason,
        p_amount_kobo: f.amountKobo,
        p_currency: f.currency,
        p_email: f.email,
        p_paystack_created_at: f.paystackCreatedAt,
      });
      if (error) fail('Flagging the payment failed', error);
    },
    async claimOrderEmail(reference) {
      const { data, error } = await db
        .from('book_orders')
        .update({ emailed_at: new Date().toISOString() })
        .eq('reference', reference)
        .is('emailed_at', null)
        .select('reference');
      if (error) fail('Claiming the order email failed', error);
      return Boolean(data?.length);
    },
    async releaseOrderEmail(reference) {
      await db.from('book_orders').update({ emailed_at: null }).eq('reference', reference);
    },
    async refund(reference) {
      const { data, error } = await db.rpc('give_one_refund', { p_reference: reference });
      if (error) fail('Recording the refund failed', error);
      return data as string;
    },
    async redeemBegin(code, email, clientKey) {
      const { data, error } = await db.rpc('give_one_redeem_begin', { p_code: code, p_email: email, p_client_key: clientKey });
      if (error) fail('Starting the redemption failed', error);
      return (data as Array<{ result: 'ok' | 'retry' | 'rejected' | 'rate_limited'; code_id: string | null }>)[0];
    },
    async deliveryClaim(codeId) {
      const { data, error } = await db.rpc('give_one_delivery_claim', { p_code_id: codeId });
      if (error) fail('Claiming the delivery failed', error);
      return (data as string | null) ?? null;
    },
    async deliveryDone(codeId, sent) {
      const { error } = await db.rpc('give_one_delivery_done', { p_code_id: codeId, p_sent: sent });
      if (error) fail('Finishing the delivery failed', error);
    },
  };
}

export async function verifyWithPaystack(reference: string, paystackKey: string): Promise<PaystackTransaction | null> {
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${paystackKey}` },
  });
  const body = (await res.json().catch(() => ({ status: false }))) as { status?: boolean; data?: PaystackTransaction };
  if (!res.ok || !body.status || !body.data) return null;
  return body.data;
}

export function liveBookDeps(env: ServerEnv = serverEnv()): BookDeps & { db: SupabaseClient; env: ServerEnv } {
  const db = adminClient(env);
  return {
    env,
    db,
    store: supabaseStore(db),
    files: {
      async signedUrl(path, ttlSeconds, downloadName) {
        const { data, error } = await db.storage.from(BOOK_BUCKET).createSignedUrl(path, ttlSeconds, { download: downloadName });
        if (error || !data?.signedUrl) {
          console.error('Signed URL failed for a book file', error?.message);
          return '';
        }
        return data.signedUrl;
      },
      async download(path) {
        const { data, error } = await db.storage.from(BOOK_BUCKET).download(path);
        if (error || !data) {
          console.error('Could not attach a book file; sending links only', error?.message);
          return null;
        }
        return new Uint8Array(await data.arrayBuffer());
      },
    },
    verifyPayment: reference => verifyWithPaystack(reference, env.paystackKey),
    sendEmail: resendMailer(env),
    now: () => Date.now(),
  };
}
