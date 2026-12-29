import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Shared by deliver-book (called by the buyer's browser) and paystack-webhook (called by Paystack).
// Both paths verify the payment with Paystack, record the order once, and email the book once,
// so the buyer still gets their book by email even if their browser closes right after paying.
//
// Secrets (npx supabase secrets set ...):
//   PAYSTACK_SECRET_KEY   required  sk_live_... (never put this in the Angular app)
//   RESEND_API_KEY        required  for the delivery email
//   NEWSLETTER_FROM_NAME / NEWSLETTER_FROM_EMAIL  sender (shared with send-newsletter)
//   BOOK_FILE_PATH        optional  default beyond-the-diagnosis.pdf (in the "books" bucket)
//   GUIDE_FILE_PATH       optional  default Clinic-Referral-Directory.pdf (clinic referral directory, same bucket)
//   SITE_URL              optional  default https://www.marvicspringville.com

// Pricing: keep in sync with src/app/core/config/book-pricing.ts
export const BOOK_LAUNCH_AT = Date.parse('2026-12-14T00:00:00+01:00'); // 14 Dec 2026, 00:00 Lagos time
export const BOOK_PRELAUNCH_PRICE_KOBO = 750_000; // ₦7,500
export const BOOK_PRICE_KOBO = 1_250_000; // ₦12,500
// Someone who opened checkout just before midnight on launch eve still gets the pre-launch price.
const PRICE_GRACE_MS = 60 * 60 * 1000;

export const BOOK_REFERENCE_PREFIX = 'BOOK-BTD';
const BOOK_BUCKET = 'books';
const BOOK_TITLE = 'Beyond The Diagnosis';
const GUIDE_DOWNLOAD_NAME = 'Clinic-Referral-Directory.pdf';
const LINK_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const REFERENCE_PATTERN = /^[A-Za-z0-9._=-]{6,100}$/;

export class DeliveryError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export interface DeliveryResult {
  downloadUrl: string;
  guideUrl: string;
  email: string;
  emailed: boolean;
  expiresInSeconds: number;
}

export function expectedPriceKobo(paidAtMs: number): number {
  return paidAtMs < BOOK_LAUNCH_AT + PRICE_GRACE_MS ? BOOK_PRELAUNCH_PRICE_KOBO : BOOK_PRICE_KOBO;
}

export function isValidReference(reference: string): boolean {
  return REFERENCE_PATTERN.test(reference);
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function buildEmailHtml(params: { name: string; downloadUrl: string; guideUrl: string; reference: string; siteUrl: string }): string {
  const greeting = params.name ? `Dear ${escapeHtml(params.name.split(' ')[0])},` : 'Hello,';
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Your copy of ${BOOK_TITLE}</title></head>
<body style="margin:0;padding:0;background:#f7f5ef;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#241f1b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f5ef;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #e5ded1;border-radius:12px;overflow:hidden;">
        <tr><td style="background:#310607;padding:24px 32px;color:#ffffff;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#d8c28d;margin-bottom:6px;">MarvicSpringville</div>
          <div style="font-family:Georgia,serif;font-size:24px;line-height:1.25;color:#ffffff;">Your copy of ${BOOK_TITLE} is here</div>
        </td></tr>
        <tr><td style="padding:32px;">
          <p style="margin:0 0 16px;font-size:16px;line-height:1.72;color:#3c3630;">${greeting}</p>
          <p style="margin:0 0 16px;font-size:16px;line-height:1.72;color:#3c3630;">Thank you for your purchase. <strong>Your book is attached to this email as a PDF${params.guideUrl ? ', together with your free Clinic Referral Directory (mobile-friendly PDF)' : ''}.</strong> Open the attachment to start reading, and save it to your phone or computer so it is always with you.</p>
          ${params.guideUrl ? `<p style="margin:0 0 16px;font-size:16px;line-height:1.72;color:#3c3630;">The <strong>Clinic Referral Directory</strong> lists 829 clinics across 33 states and the FCT that you can contact for HIV testing, treatment and support. It opens on any phone: tap your state to jump to it, and tap a number to call.</p>` : ''}
          <p style="margin:0 0 8px;font-size:15px;line-height:1.7;color:#3c3630;">Can't open the attachments? Use these download buttons instead:</p>
          <p style="margin:16px 0 24px;">
            <a href="${escapeHtml(params.downloadUrl)}" style="display:inline-block;margin:0 8px 8px 0;padding:14px 24px;border-radius:999px;background:#4a0809;color:#ffffff;font-weight:700;text-decoration:none;">Download your book (PDF)</a>
            ${params.guideUrl ? `<a href="${escapeHtml(params.guideUrl)}" style="display:inline-block;margin:0 8px 8px 0;padding:13px 23px;border-radius:999px;border:1px solid #4a0809;color:#4a0809;font-weight:700;text-decoration:none;">Download the Clinic Referral Directory</a>` : ''}
          </p>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#625b52;">The download buttons work for 7 days. Keep this email: if you ever lose the book, reply with your payment reference and we will send it again.</p>
          <p style="margin:0 0 16px;font-size:13px;color:#7a7268;">Payment reference: <code>${escapeHtml(params.reference)}</code></p>
          <div style="margin-top:28px;padding-top:20px;border-top:1px solid #ebe5d9;">
            <p style="margin:0;font-family:Georgia,serif;font-size:16px;color:#241f1b;">With hope and compassion,</p>
            <p style="margin:4px 0 0;font-size:14px;color:#625b52;">Dr. Maryann Lawani &amp; the MarvicSpringville team</p>
          </div>
        </td></tr>
        <tr><td style="background:#f2ede2;padding:20px 32px;font-size:12px;line-height:1.6;color:#6d655b;">
          <p style="margin:0;">You are receiving this email because you bought ${BOOK_TITLE} at <a href="${escapeHtml(params.siteUrl)}" style="color:#4a0809;">MarvicSpringville</a>.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

type PaystackMetadata = { custom_fields?: Array<{ variable_name?: string; value?: unknown }> } | string | null;

interface PaystackTransaction {
  status: string;
  reference: string;
  amount: number;
  currency: string;
  paid_at?: string;
  paidAt?: string;
  customer?: { email?: string; first_name?: string | null; last_name?: string | null; phone?: string | null };
  metadata?: PaystackMetadata;
  subaccount?: { subaccount_code?: string } | null;
  fees_split?: { subaccount?: number } | null;
}

function customField(metadata: PaystackMetadata | undefined, name: string): string {
  if (!metadata || typeof metadata === 'string') return '';
  const field = metadata.custom_fields?.find(f => f.variable_name === name);
  return field?.value == null ? '' : String(field.value);
}

function config() {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const paystackKey = Deno.env.get('PAYSTACK_SECRET_KEY') ?? '';
  if (!supabaseUrl || !serviceKey || !paystackKey) {
    throw new DeliveryError(500, 'Book delivery is not configured yet (missing server secrets).');
  }
  return {
    supabaseUrl,
    serviceKey,
    paystackKey,
    resendKey: Deno.env.get('RESEND_API_KEY') ?? '',
    fromName: Deno.env.get('NEWSLETTER_FROM_NAME') ?? 'MarvicSpringville',
    fromEmail: Deno.env.get('NEWSLETTER_FROM_EMAIL') ?? 'onboarding@resend.dev',
    siteUrl: (Deno.env.get('SITE_URL') ?? 'https://www.marvicspringville.com').replace(/\/$/, ''),
    filePath: Deno.env.get('BOOK_FILE_PATH') ?? 'beyond-the-diagnosis.pdf',
    guidePath: Deno.env.get('GUIDE_FILE_PATH') ?? 'Clinic-Referral-Directory.pdf',
  };
}

export function paystackSecretKey(): string {
  return Deno.env.get('PAYSTACK_SECRET_KEY') ?? '';
}

async function verifyWithPaystack(reference: string, paystackKey: string): Promise<PaystackTransaction> {
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${paystackKey}` },
  });
  const body = (await res.json().catch(() => ({ status: false }))) as { status?: boolean; data?: PaystackTransaction };
  const tx = body.data;
  if (!res.ok || !body.status || !tx || tx.status !== 'success') {
    throw new DeliveryError(402, 'We could not confirm this payment yet. If you were charged, contact us with your reference.');
  }
  return tx;
}

/** Works out which affiliate (if any) earned this sale, from the Paystack subaccount the money was split with. */
async function resolveAffiliate(admin: SupabaseClient, tx: PaystackTransaction) {
  const subaccountCode = tx.subaccount?.subaccount_code ?? '';
  if (!subaccountCode) return { code: null, commissionKobo: null, needsReview: false };

  const { data } = await admin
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

/**
 * Verifies the payment, records the order (once), emails the book with the PDF attached (once),
 * and returns a 7-day download link. Safe to call many times for the same reference.
 */
export async function deliverBookOrder(reference: string): Promise<DeliveryResult> {
  if (!isValidReference(reference)) throw new DeliveryError(400, 'A valid payment reference is required.');
  const cfg = config();

  // 1. Never trust the browser: confirm the payment with Paystack.
  const tx = await verifyWithPaystack(reference, cfg.paystackKey);
  const paidAtIso = tx.paid_at ?? tx.paidAt ?? new Date().toISOString();
  const paidAtMs = Date.parse(paidAtIso) || Date.now();
  if (tx.currency !== 'NGN' || tx.amount < expectedPriceKobo(paidAtMs)) {
    throw new DeliveryError(402, 'This payment does not match the price of the book. Please contact us with your reference.');
  }

  const email = (tx.customer?.email ?? '').trim().toLowerCase();
  if (!email) throw new DeliveryError(422, 'The payment has no customer email.');
  const name = customField(tx.metadata, 'customer_name')
    || [tx.customer?.first_name, tx.customer?.last_name].filter(Boolean).join(' ');
  const phone = customField(tx.metadata, 'phone') || (tx.customer?.phone ?? '');

  const admin = createClient(cfg.supabaseUrl, cfg.serviceKey, { auth: { persistSession: false } });

  // 2. Record the order (idempotent on the Paystack reference).
  const { data: existing, error: readError } = await admin
    .from('book_orders')
    .select('reference, emailed_at, download_count')
    .eq('reference', reference)
    .maybeSingle();
  if (readError) throw readError;

  if (!existing) {
    const affiliate = await resolveAffiliate(admin, tx);
    const { error: insertError } = await admin.from('book_orders').insert({
      reference,
      email,
      name,
      phone,
      amount_kobo: tx.amount,
      currency: tx.currency,
      paid_at: paidAtIso,
      affiliate_code: affiliate.code,
      affiliate_commission_kobo: affiliate.commissionKobo,
      needs_review: affiliate.needsReview,
    });
    if (insertError && insertError.code !== '23505') throw insertError;
  }

  // 3. Private 7-day download link.
  const { data: signed, error: signError } = await admin.storage
    .from(BOOK_BUCKET)
    .createSignedUrl(cfg.filePath, LINK_TTL_SECONDS, { download: 'Beyond-The-Diagnosis.pdf' });
  if (signError || !signed?.signedUrl) {
    console.error('Signed URL failed', signError);
    throw new DeliveryError(500, 'Your payment is confirmed, but the book file is unavailable right now. We will email it to you shortly.');
  }
  const downloadUrl = signed.signedUrl;

  // The bonus referral guide is a nice-to-have: if it is missing, still deliver the book.
  const { data: guideSigned, error: guideError } = await admin.storage
    .from(BOOK_BUCKET)
    .createSignedUrl(cfg.guidePath, LINK_TTL_SECONDS, { download: GUIDE_DOWNLOAD_NAME });
  if (guideError) console.error('Referral guide signed URL failed', guideError);
  const guideUrl = guideSigned?.signedUrl ?? '';

  // 4. Email the book once. "Claim" the email first so the browser and the webhook never both send it.
  let emailed = Boolean(existing?.emailed_at);
  if (!emailed && cfg.resendKey) {
    const { data: claimed } = await admin
      .from('book_orders')
      .update({ emailed_at: new Date().toISOString() })
      .eq('reference', reference)
      .is('emailed_at', null)
      .select('reference');

    if (!claimed?.length) {
      emailed = true; // another request is sending (or already sent) it
    } else {
      emailed = await sendBookEmail(admin, cfg, { email, name, reference, downloadUrl, guideUrl });
      if (!emailed) {
        await admin.from('book_orders').update({ emailed_at: null }).eq('reference', reference);
      }
    }
  }

  return { downloadUrl, guideUrl, email, emailed, expiresInSeconds: LINK_TTL_SECONDS };
}

async function sendBookEmail(
  admin: SupabaseClient,
  cfg: ReturnType<typeof config>,
  params: { email: string; name: string; reference: string; downloadUrl: string; guideUrl: string },
): Promise<boolean> {
  const attachments: Array<{ filename: string; content: string }> = [];
  const { data: file, error: fileError } = await admin.storage.from(BOOK_BUCKET).download(cfg.filePath);
  if (file && !fileError) {
    attachments.push({
      filename: 'Beyond-The-Diagnosis.pdf',
      content: toBase64(new Uint8Array(await file.arrayBuffer())),
    });
  } else {
    console.error('Could not attach the book PDF; sending the link only', fileError);
  }
  if (params.guideUrl) {
    const { data: guide, error: guideError } = await admin.storage.from(BOOK_BUCKET).download(cfg.guidePath);
    if (guide && !guideError) {
      attachments.push({
        filename: GUIDE_DOWNLOAD_NAME,
        content: toBase64(new Uint8Array(await guide.arrayBuffer())),
      });
    } else {
      console.error('Could not attach the referral guide; sending the link only', guideError);
    }
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `${cfg.fromName} <${cfg.fromEmail}>`,
      to: [params.email],
      subject: `Your copy of ${BOOK_TITLE} is here`,
      html: buildEmailHtml({ ...params, siteUrl: cfg.siteUrl }),
      attachments,
    }),
  });
  if (!res.ok) {
    console.error('Resend delivery email failed', res.status, await res.text().catch(() => ''));
    return false;
  }
  return true;
}
