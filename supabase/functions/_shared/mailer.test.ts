// deno test supabase/functions/_shared
import { assertEquals } from 'jsr:@std/assert@1';
import type { ServerEnv } from './env.ts';
import { resendMailer } from './mailer.ts';
import { validateSponsorEnquiry } from './sponsor.ts';

const env = (overrides: Partial<ServerEnv>): ServerEnv => ({
  supabaseUrl: 'x', serviceKey: 'x', paystackKey: 'sk_test_x', resendKey: 're_x', fromEmail: 'books@example.com',
  siteUrl: 'https://example.test', bookFilePath: 'a', guideFilePath: 'b', sponsorInbox: 'hello@example.com',
  cutoverAtMs: null, testMode: true, emailTestRecipient: 'owner@example.com', ...overrides,
});

function capture() {
  const sent: Array<Record<string, unknown>> = [];
  const fetcher = (async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)));
    return new Response('{}', { status: 200 });
  }) as typeof fetch;
  return { sent, fetcher };
}

Deno.test('test mode sends every email only to the test recipient, marked [TEST]', async () => {
  const { sent, fetcher } = capture();
  const ok = await resendMailer(env({}), fetcher)({ to: 'real.buyer@example.com', subject: 'Your ebook from MarvicSpringville', html: '' });
  assertEquals(ok, true);
  assertEquals(sent[0].to, ['owner@example.com']);
  assertEquals(sent[0].subject, '[TEST] Your ebook from MarvicSpringville');
  assertEquals(sent[0].from, 'MarvicSpringville <books@example.com>');
});

Deno.test('test mode without a test recipient sends nothing', async () => {
  const { sent, fetcher } = capture();
  assertEquals(await resendMailer(env({ emailTestRecipient: '' }), fetcher)({ to: 'a@b.co', subject: 's', html: '' }), false);
  assertEquals(sent.length, 0);
});

Deno.test('live mode sends to the real recipient', async () => {
  const { sent, fetcher } = capture();
  await resendMailer(env({ testMode: false, paystackKey: 'sk_live_x' }), fetcher)({ to: 'a@b.co', subject: 's', html: '' });
  assertEquals(sent[0].to, ['a@b.co']);
});

Deno.test('sponsor form: honeypot and too-fast submissions are treated as spam', () => {
  const now = 1_000_000_000;
  const good = { organisation: 'Acme Foundation', contactName: 'Bola', email: 'bola@acme.org', copies: 20, message: 'Hi', startedAt: now - 30_000 };
  assertEquals(validateSponsorEnquiry(good, now).kind, 'ok');
  assertEquals(validateSponsorEnquiry({ ...good, website: 'http://spam' }, now).kind, 'spam');
  assertEquals(validateSponsorEnquiry({ ...good, startedAt: now - 500 }, now).kind, 'spam');
  assertEquals(validateSponsorEnquiry({ ...good, startedAt: undefined }, now).kind, 'spam');
  assertEquals(validateSponsorEnquiry({ ...good, email: 'nope' }, now).kind, 'invalid');
  assertEquals(validateSponsorEnquiry({ ...good, copies: 0 }, now).kind, 'invalid');
  assertEquals(validateSponsorEnquiry({ ...good, copies: 2.5 }, now).kind, 'invalid');
  assertEquals(validateSponsorEnquiry({ ...good, organisation: 'A' }, now).kind, 'invalid');
  assertEquals(validateSponsorEnquiry({ ...good, message: 'x'.repeat(2001) }, now).kind, 'invalid');
});
