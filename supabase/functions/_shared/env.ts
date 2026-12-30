// Server settings, read from Supabase secrets (npx supabase secrets set NAME=value) or, locally, from
// supabase/functions/.env.test.local (gitignored). Values are never logged.

import { parseCutover } from './payment-rules.ts';

export class ConfigError extends Error {}

export interface ServerEnv {
  supabaseUrl: string;
  serviceKey: string;
  paystackKey: string;
  resendKey: string;
  fromEmail: string;
  siteUrl: string;
  bookFilePath: string;
  guideFilePath: string;
  sponsorInbox: string;
  cutoverAtMs: number | null;
  /** True with a Paystack test key, or APP_MODE=test. Emails then go only to emailTestRecipient. */
  testMode: boolean;
  emailTestRecipient: string;
}

export function serverEnv(): ServerEnv {
  const get = (name: string) => (Deno.env.get(name) ?? '').trim();
  const supabaseUrl = get('SUPABASE_URL');
  const serviceKey = get('SUPABASE_SERVICE_ROLE_KEY');
  const paystackKey = get('PAYSTACK_SECRET_KEY');
  if (!supabaseUrl || !serviceKey || !paystackKey) {
    throw new ConfigError('Missing server secrets (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or PAYSTACK_SECRET_KEY).');
  }

  const appMode = get('APP_MODE').toLowerCase();
  const testKey = paystackKey.startsWith('sk_test_');
  if (appMode === 'test' && !testKey) {
    throw new ConfigError('APP_MODE=test requires a Paystack TEST secret key (sk_test_...).');
  }

  return {
    supabaseUrl,
    serviceKey,
    paystackKey,
    resendKey: get('RESEND_API_KEY'),
    fromEmail: get('BOOK_FROM_EMAIL') || get('NEWSLETTER_FROM_EMAIL') || 'onboarding@resend.dev',
    siteUrl: (get('SITE_URL') || 'https://www.marvicspringville.com').replace(/\/$/, ''),
    bookFilePath: get('BOOK_FILE_PATH') || 'beyond-the-diagnosis.pdf',
    guideFilePath: get('GUIDE_FILE_PATH') || 'Clinic-Referral-Directory.pdf',
    sponsorInbox: get('SPONSOR_INBOX') || 'hello@marvicspringville.com',
    cutoverAtMs: parseCutover(get('BOOK_PRICE_CUTOVER_AT')),
    testMode: testKey || appMode === 'test',
    emailTestRecipient: get('EMAIL_TEST_RECIPIENT').toLowerCase(),
  };
}
