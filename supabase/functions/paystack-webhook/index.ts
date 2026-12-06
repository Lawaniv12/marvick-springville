import { BOOK_REFERENCE_PREFIX, deliverBookOrder, DeliveryError, paystackSecretKey } from '../_shared/book.ts';

// Paystack calls this URL after every successful payment, even if the buyer's browser has closed.
// For book purchases it verifies the payment and emails the book (once).
//
// Deploy WITHOUT JWT verification (Paystack cannot send a Supabase token):
//   npx supabase functions deploy paystack-webhook --no-verify-jwt --project-ref <ref>
// Then in Paystack: Settings -> API Keys & Webhooks -> Live Webhook URL:
//   https://<project-ref>.supabase.co/functions/v1/paystack-webhook

async function hmacSha512Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(signature)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async request => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const secret = paystackSecretKey();
  if (!secret) return new Response('Not configured', { status: 500 });

  // Only accept events genuinely signed by Paystack.
  const raw = await request.text();
  const signature = (request.headers.get('x-paystack-signature') ?? '').toLowerCase();
  if (!signature || !safeEqual(await hmacSha512Hex(secret, raw), signature)) {
    return new Response('Invalid signature', { status: 401 });
  }

  let event: { event?: string; data?: { reference?: string } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response('Bad payload', { status: 400 });
  }

  const reference = event.data?.reference ?? '';
  // Other payments on the site (consultations etc.) are acknowledged and ignored here.
  if (event.event !== 'charge.success' || !reference.startsWith(BOOK_REFERENCE_PREFIX)) {
    return new Response('ignored', { status: 200 });
  }

  try {
    const result = await deliverBookOrder(reference);
    console.log('Book delivered via webhook', reference, 'emailed:', result.emailed);
    // If the email failed, ask Paystack to retry later.
    return new Response(result.emailed ? 'ok' : 'email pending', { status: result.emailed ? 200 : 500 });
  } catch (err) {
    if (err instanceof DeliveryError && err.status < 500) {
      // Payment not valid for the book (wrong amount etc.): retrying will not help.
      console.warn('Webhook delivery refused', reference, err.message);
      return new Response('refused', { status: 200 });
    }
    console.error('Webhook delivery failed', reference, err);
    return new Response('error', { status: 500 });
  }
});
