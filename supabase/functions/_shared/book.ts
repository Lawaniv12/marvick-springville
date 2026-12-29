// Book delivery, shared by deliver-book (called by the buyer's browser) and paystack-webhook (called by
// Paystack). Both verify the payment with Paystack on the server, check it against the order stored when
// checkout started, record it once (adding one donated copy), and email the ebook once.
//
// All I/O goes through BookDeps, so book.test.ts can run every path with fakes. Real implementations
// are in deps.ts.

import { decidePayment, type OrderKind, type StoredCheckout } from './payment-rules.ts';
import { BOOK_REFERENCE_PREFIX } from './pricing.ts';
import type { ServerEnv } from './env.ts';
import {
  BOOK_ATTACHMENT_NAME,
  BOOK_EMAIL_SUBJECT,
  GUIDE_ATTACHMENT_NAME,
  type SendEmail,
  toBase64,
} from './mailer.ts';
import { buyerEmailHtml, patientEmailHtml } from './emails.ts';

export { BOOK_REFERENCE_PREFIX };

const BUYER_LINK_TTL_SECONDS = 60 * 60 * 24 * 7; // links in the buyer's email: 7 days
const PATIENT_SCREEN_LINK_TTL_SECONDS = 60 * 60; // on-screen links after redeeming a code: 1 hour
const REFERENCE_PATTERN = /^[A-Za-z0-9._=-]{6,100}$/;

export const REVIEW_MESSAGE =
  'We could not match this payment to an order automatically, so a person will check it. If you were charged, you will not lose your money: email hello@marvicspringville.com with your payment reference.';
export const CODE_REJECTED_MESSAGE =
  "This code can't be used. Please ask the person who gave it to you for a new one.";

export class DeliveryError extends Error {
  constructor(readonly status: number, message: string, readonly review = false) {
    super(message);
  }
}

export interface PaystackTransaction {
  status: string;
  reference: string;
  amount: number;
  currency: string;
  paid_at?: string;
  paidAt?: string;
  created_at?: string;
  createdAt?: string;
  customer?: { email?: string; first_name?: string | null; last_name?: string | null; phone?: string | null };
  metadata?: unknown;
  subaccount?: { subaccount_code?: string } | null;
  fees_split?: { subaccount?: number } | null;
}

export interface AffiliateResult {
  code: string | null;
  commissionKobo: number | null;
  needsReview: boolean;
}

export interface BookStore {
  getCheckout(reference: string): Promise<StoredCheckout | null>;
  getOrder(reference: string): Promise<{ order_kind: OrderKind; emailed_at: string | null } | null>;
  resolveAffiliate(tx: PaystackTransaction): Promise<AffiliateResult>;
  recordPayment(order: {
    reference: string;
    email: string;
    name: string;
    phone: string;
    amountKobo: number;
    currency: string;
    paidAt: string;
    kind: OrderKind;
    affiliate: AffiliateResult;
  }): Promise<{ is_new: boolean; donated: boolean }>;
  flagPayment(flag: { reference: string; reason: string; amountKobo: number | null; currency: string | null; email: string | null; paystackCreatedAt: string | null }): Promise<void>;
  /** Claims the right to send the order email; false if it was already claimed or sent. */
  claimOrderEmail(reference: string): Promise<boolean>;
  releaseOrderEmail(reference: string): Promise<void>;
  refund(reference: string): Promise<string>;
  redeemBegin(code: string, email: string, clientKey: string): Promise<{ result: 'ok' | 'retry' | 'rejected' | 'rate_limited'; code_id: string | null }>;
  deliveryClaim(codeId: string): Promise<string | null>;
  deliveryDone(codeId: string, sent: boolean): Promise<void>;
}

export interface BookFiles {
  signedUrl(path: string, ttlSeconds: number, downloadName: string): Promise<string>;
  download(path: string): Promise<Uint8Array | null>;
}

export interface BookDeps {
  env: Pick<ServerEnv, 'siteUrl' | 'bookFilePath' | 'guideFilePath' | 'cutoverAtMs'>;
  store: BookStore;
  files: BookFiles;
  /** Server-side Paystack verify. Returns null when Paystack does not report a successful payment. */
  verifyPayment(reference: string): Promise<PaystackTransaction | null>;
  sendEmail: SendEmail;
  now(): number;
}

export interface DeliveryResult {
  downloadUrl: string;
  guideUrl: string;
  emailed: boolean;
  expiresInSeconds: number;
  /** True when this order funded a donated copy (standard ₦5,000 orders). */
  giveOne: boolean;
}

export function isValidReference(reference: string): boolean {
  return REFERENCE_PATTERN.test(reference);
}

function customField(metadata: unknown, name: string): string {
  if (!metadata || typeof metadata !== 'object') return '';
  const fields = (metadata as { custom_fields?: Array<{ variable_name?: string; value?: unknown }> }).custom_fields;
  const field = Array.isArray(fields) ? fields.find(f => f?.variable_name === name) : undefined;
  return field?.value == null ? '' : String(field.value);
}

function timeMs(value: string | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

async function signedLinks(deps: BookDeps, ttlSeconds: number) {
  const downloadUrl = await deps.files.signedUrl(deps.env.bookFilePath, ttlSeconds, BOOK_ATTACHMENT_NAME);
  if (!downloadUrl) {
    throw new DeliveryError(500, 'The ebook file is unavailable right now. Please try again shortly, or contact hello@marvicspringville.com.');
  }
  // The directory is a bonus: if it is missing, still deliver the ebook.
  const guideUrl = await deps.files.signedUrl(deps.env.guideFilePath, ttlSeconds, GUIDE_ATTACHMENT_NAME).catch(() => '');
  return { downloadUrl, guideUrl };
}

async function attachments(deps: BookDeps, includeGuide: boolean) {
  const list: Array<{ filename: string; content: string }> = [];
  const book = await deps.files.download(deps.env.bookFilePath);
  if (book) list.push({ filename: BOOK_ATTACHMENT_NAME, content: toBase64(book) });
  if (includeGuide) {
    const guide = await deps.files.download(deps.env.guideFilePath);
    if (guide) list.push({ filename: GUIDE_ATTACHMENT_NAME, content: toBase64(guide) });
  }
  return list;
}

/**
 * Verifies the payment, records the order once (adding one donated copy for a standard order), emails the
 * ebook once, and returns 7-day download links. Safe to call many times for the same reference.
 * Payments that fail the checks are flagged for review and never fulfilled automatically.
 */
export async function deliverBookOrder(reference: string, deps: BookDeps): Promise<DeliveryResult> {
  if (!isValidReference(reference)) throw new DeliveryError(400, 'A valid payment reference is required.');

  // 1. Never trust the browser: confirm the payment with Paystack.
  const tx = await deps.verifyPayment(reference);
  if (!tx || tx.status !== 'success' || tx.reference !== reference) {
    throw new DeliveryError(402, 'We could not confirm this payment yet. If you were charged, contact us with your reference.');
  }

  const email = (tx.customer?.email ?? '').trim().toLowerCase();
  const createdAt = tx.created_at ?? tx.createdAt ?? null;
  const flag = async (reason: string) => {
    await deps.store.flagPayment({
      reference,
      reason,
      amountKobo: typeof tx.amount === 'number' ? tx.amount : null,
      currency: tx.currency ?? null,
      email: email || null,
      paystackCreatedAt: createdAt,
    });
    console.warn('Book payment flagged for review', reference, reason);
    return new DeliveryError(402, REVIEW_MESSAGE, true);
  };

  // 2. Check it against the order stored at checkout (or the narrow legacy rules).
  const [existing, checkout] = await Promise.all([deps.store.getOrder(reference), deps.store.getCheckout(reference)]);
  const decision = decidePayment({
    payment: { reference, amount: tx.amount, currency: tx.currency, createdAtMs: timeMs(createdAt ?? undefined), metadata: tx.metadata },
    checkout,
    existingOrderKind: existing?.order_kind ?? null,
    cutoverAtMs: deps.env.cutoverAtMs,
    nowMs: deps.now(),
  });
  if (!decision.ok) throw await flag(decision.reason);
  if (!email) throw await flag('no_customer_email');

  // 3. Record the order once. A new standard order adds exactly one donated copy.
  const name = customField(tx.metadata, 'customer_name') || [tx.customer?.first_name, tx.customer?.last_name].filter(Boolean).join(' ');
  if (!decision.alreadyFulfilled) {
    await deps.store.recordPayment({
      reference,
      email,
      name,
      phone: customField(tx.metadata, 'phone') || (tx.customer?.phone ?? ''),
      amountKobo: tx.amount,
      currency: tx.currency,
      paidAt: tx.paid_at ?? tx.paidAt ?? new Date(deps.now()).toISOString(),
      kind: decision.kind,
      affiliate: await deps.store.resolveAffiliate(tx),
    });
  }
  const giveOne = decision.kind === 'standard';

  // 4. Download links.
  const { downloadUrl, guideUrl } = await signedLinks(deps, BUYER_LINK_TTL_SECONDS);

  // 5. Email once. Claim first so the browser and the webhook never both send it.
  let emailed = Boolean(existing?.emailed_at);
  if (!emailed) {
    if (!(await deps.store.claimOrderEmail(reference))) {
      emailed = true; // another request is sending (or already sent) it
    } else {
      emailed = await deps.sendEmail({
        to: email,
        subject: BOOK_EMAIL_SUBJECT,
        html: buyerEmailHtml({ name, reference, downloadUrl, guideUrl, giveOne, siteUrl: deps.env.siteUrl }),
        attachments: await attachments(deps, Boolean(guideUrl)),
      });
      if (!emailed) await deps.store.releaseOrderEmail(reference);
    }
  }

  return { downloadUrl, guideUrl, emailed, expiresInSeconds: BUYER_LINK_TTL_SECONDS, giveOne };
}

/** Handles a Paystack refund: withdraws the donated copy if it is still in the pool. */
export async function refundBookOrder(reference: string, deps: Pick<BookDeps, 'store'>): Promise<string> {
  if (!isValidReference(reference) || !reference.startsWith(`${BOOK_REFERENCE_PREFIX}-`)) return 'ignored';
  return deps.store.refund(reference);
}

export type RedeemOutcome =
  | { status: 'ok'; downloadUrl: string; guideUrl: string; emailed: boolean; expiresInSeconds: number }
  | { status: 'rejected' }
  | { status: 'rate_limited' };

/**
 * Redeems a patient code. Uses at most one donated copy per code: a retry with the same code and email
 * after a failed send reuses it. Never logs the code or the email.
 */
export async function redeemPatientCode(input: { code: string; email: string; clientKey: string }, deps: BookDeps): Promise<RedeemOutcome> {
  const started = await deps.store.redeemBegin(input.code, input.email, input.clientKey);
  if (started.result === 'rate_limited') return { status: 'rate_limited' };
  if (started.result === 'rejected' || !started.code_id) return { status: 'rejected' };

  const codeId = started.code_id;
  const { downloadUrl, guideUrl } = await signedLinks(deps, PATIENT_SCREEN_LINK_TTL_SECONDS);

  const sendTo = await deps.store.deliveryClaim(codeId);
  if (!sendTo) {
    // Another request is sending it right now. The on-screen download still works.
    return { status: 'ok', downloadUrl, guideUrl, emailed: true, expiresInSeconds: PATIENT_SCREEN_LINK_TTL_SECONDS };
  }

  let sent = false;
  try {
    // Links inside the email last 7 days, like a buyer's; the on-screen links above last 1 hour.
    const emailLinks = await signedLinks(deps, BUYER_LINK_TTL_SECONDS);
    sent = await deps.sendEmail({
      to: sendTo,
      subject: BOOK_EMAIL_SUBJECT,
      html: patientEmailHtml({ ...emailLinks, siteUrl: deps.env.siteUrl }),
      attachments: await attachments(deps, Boolean(emailLinks.guideUrl)),
    });
  } finally {
    // On success this deletes the email address; on failure it releases the claim for a safe retry.
    await deps.store.deliveryDone(codeId, sent);
  }

  return { status: 'ok', downloadUrl, guideUrl, emailed: sent, expiresInSeconds: PATIENT_SCREEN_LINK_TTL_SECONDS };
}
