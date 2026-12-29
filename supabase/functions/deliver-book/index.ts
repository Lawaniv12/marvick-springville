import { deliverBookOrder, DeliveryError } from '../_shared/book.ts';
import { liveBookDeps } from '../_shared/deps.ts';
import { corsHeaders, json, readJson } from '../_shared/http.ts';

// Called by the buyer's browser right after Paystack reports success.
// Verifies the payment on the server, emails the ebook (once) and returns 7-day download links.
// The paystack-webhook function does the same thing independently, in case the browser closes.

Deno.serve(async request => {
  const headers = corsHeaders(request.headers.get('origin'));
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, headers);

  try {
    const payload = await readJson(request);
    const reference = typeof payload.reference === 'string' ? payload.reference.trim() : '';
    const result = await deliverBookOrder(reference, liveBookDeps());
    return json(result, 200, headers);
  } catch (err) {
    if (err instanceof DeliveryError) return json({ error: err.message, review: err.review }, err.status, headers);
    console.error('deliver-book failed', (err as Error)?.message);
    return json({ error: 'Something went wrong delivering your ebook. Please contact us with your payment reference.' }, 500, headers);
  }
});
