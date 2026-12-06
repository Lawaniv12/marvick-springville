import { deliverBookOrder, DeliveryError } from '../_shared/book.ts';

// Called by the buyer's browser right after Paystack reports success.
// Verifies the payment on the server, emails the book (once) and returns a 7-day download link.
// The paystack-webhook function does the same thing independently, in case the browser closes.

function corsHeaders(origin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin ?? '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function json(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async request => {
  const headers = corsHeaders(request.headers.get('origin'));
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, headers);

  try {
    const payload = (await request.json().catch(() => ({}))) as { reference?: unknown };
    const reference = typeof payload.reference === 'string' ? payload.reference.trim() : '';
    const result = await deliverBookOrder(reference);
    return json(result, 200, headers);
  } catch (err) {
    if (err instanceof DeliveryError) return json({ error: err.message }, err.status, headers);
    console.error('deliver-book failed', err);
    return json({ error: 'Something went wrong delivering your book. Please contact us with your payment reference.' }, 500, headers);
  }
});
