import { CODE_REJECTED_MESSAGE, redeemPatientCode } from '../_shared/book.ts';
import { liveBookDeps } from '../_shared/deps.ts';
import { clientKey, corsHeaders, json, readJson } from '../_shared/http.ts';

// /redeem: a patient enters a code from a clinic or support group, and an email address.
// Nothing else is asked or stored. The code and email are never logged or put in a URL, and the email
// is deleted once the ebook has been sent (or after 7 days at most if sending keeps failing).
// Invalid, used and expired codes all get the same answer.

Deno.serve(async request => {
  const headers = corsHeaders(request.headers.get('origin'));
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, headers);

  try {
    const body = await readJson(request);
    const code = typeof body.code === 'string' ? body.code.slice(0, 40) : '';
    const email = typeof body.email === 'string' ? body.email.slice(0, 254) : '';

    const outcome = await redeemPatientCode({ code, email, clientKey: clientKey(request) }, liveBookDeps());
    if (outcome.status === 'rate_limited') {
      return json({ error: 'Too many attempts. Please wait 15 minutes and try again.' }, 429, headers);
    }
    if (outcome.status === 'rejected') return json({ error: CODE_REJECTED_MESSAGE }, 400, headers);
    return json(outcome, 200, headers);
  } catch (err) {
    console.error('redeem-code failed', (err as Error)?.message);
    return json({ error: 'Something went wrong. Please try again in a moment.' }, 500, headers);
  }
});
