// Sends transactional email through Resend.
//
// Privacy: the sender name is always "MarvicSpringville", and callers use neutral subjects and file names
// (no mention of HIV or the book title), because these show in inbox lists, notifications and downloads.
// Addresses are never logged.
//
// Test mode (Paystack test key or APP_MODE=test): every email goes to EMAIL_TEST_RECIPIENT only, with
// "[TEST]" in the subject. With no test recipient set, nothing is sent.

import type { ServerEnv } from './env.ts';

export const SENDER_NAME = 'MarvicSpringville';
export const BOOK_EMAIL_SUBJECT = 'Your ebook from MarvicSpringville';
export const BOOK_ATTACHMENT_NAME = 'MarvicSpringville-ebook.pdf';
export const GUIDE_ATTACHMENT_NAME = 'MarvicSpringville-clinic-directory.pdf';

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  attachments?: Array<{ filename: string; content: string }>;
}

export type SendEmail = (email: OutgoingEmail) => Promise<boolean>;

export function resendMailer(env: ServerEnv, fetcher: typeof fetch = fetch): SendEmail {
  return async email => {
    if (!env.resendKey) {
      console.error('Email not sent: RESEND_API_KEY is not set.');
      return false;
    }
    let to = email.to;
    let subject = email.subject;
    if (env.testMode) {
      if (!env.emailTestRecipient) {
        console.error('Email not sent: test mode needs EMAIL_TEST_RECIPIENT.');
        return false;
      }
      to = env.emailTestRecipient;
      subject = `[TEST] ${subject}`;
    }

    const res = await fetcher('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: `${SENDER_NAME} <${env.fromEmail}>`,
        to: [to],
        subject,
        html: email.html,
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
        ...(email.attachments?.length ? { attachments: email.attachments } : {}),
      }),
    });
    if (!res.ok) {
      // Only the status: Resend's error text can contain the recipient's address.
      console.error('Email send failed with status', res.status);
      await res.body?.cancel();
      return false;
    }
    await res.body?.cancel();
    return true;
  };
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
