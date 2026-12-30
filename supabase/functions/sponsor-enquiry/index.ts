import { adminClient } from '../_shared/deps.ts';
import { serverEnv } from '../_shared/env.ts';
import { clientKey, corsHeaders, json, readJson } from '../_shared/http.ts';
import { resendMailer } from '../_shared/mailer.ts';
import { sponsorEnquiryEmailHtml } from '../_shared/emails.ts';
import { validateSponsorEnquiry } from '../_shared/sponsor.ts';

// /sponsor: an organisation asks to sponsor copies. Enquiry only (no payment online).
// Spam protection without third parties: a hidden honeypot field, a minimum time on the form,
// and a per-IP rate limit. The enquiry is stored and emailed to SPONSOR_INBOX.

Deno.serve(async request => {
  const headers = corsHeaders(request.headers.get('origin'));
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, headers);

  try {
    const env = serverEnv();
    const check = validateSponsorEnquiry(await readJson(request), Date.now());
    // Bots get a normal-looking success so they learn nothing; nothing is stored or sent.
    if (check.kind === 'spam') return json({ ok: true }, 200, headers);
    if (check.kind === 'invalid') return json({ error: check.message }, 400, headers);

    const db = adminClient(env);
    const { data: allowed, error: limitError } = await db.rpc('give_one_rate_limit', {
      p_bucket: 'sponsor',
      p_key: clientKey(request),
      p_max: 5,
      p_window_seconds: 3600,
    });
    if (limitError) throw limitError;
    if (!allowed) return json({ error: 'Too many enquiries from this connection. Please email hello@marvicspringville.com instead.' }, 429, headers);

    const e = check.enquiry;
    const { data: row, error: insertError } = await db
      .from('sponsor_enquiries')
      .insert({ organisation: e.organisation, contact_name: e.contactName, email: e.email, copies: e.copies, message: e.message })
      .select('id')
      .single();
    if (insertError) throw insertError;

    const sent = await resendMailer(env)({
      to: env.sponsorInbox,
      replyTo: e.email,
      subject: `Sponsor enquiry: ${e.organisation.slice(0, 80)}`,
      html: sponsorEnquiryEmailHtml(e),
    });
    if (sent) await db.from('sponsor_enquiries').update({ emailed_at: new Date().toISOString() }).eq('id', row.id);

    // Stored either way, so it is never lost even if the notification email failed.
    return json({ ok: true }, 200, headers);
  } catch (err) {
    console.error('sponsor-enquiry failed', (err as Error)?.message);
    return json({ error: 'Something went wrong. Please try again, or email hello@marvicspringville.com.' }, 500, headers);
  }
});
