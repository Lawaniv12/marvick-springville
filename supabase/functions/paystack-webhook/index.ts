import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { deliverOrderEmail, verifyPaystack } from '../_shared/payments.ts';

Deno.serve(async request => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const signature = request.headers.get('x-paystack-signature');
  const secret = Deno.env.get('PAYSTACK_SECRET_KEY');
  if (!signature || !secret) return new Response('Unauthorized', { status: 401 });
  const rawBody = await request.text();
  const expected = await hmacSha512(secret, rawBody);
  if (!constantTimeEqual(signature, expected)) return new Response('Unauthorized', { status: 401 });
  try {
    const event = JSON.parse(rawBody);
    if (event.event !== 'charge.success' || typeof event.data?.reference !== 'string') {
      return new Response('Ignored', { status: 200 });
    }
    const reference = event.data.reference as string;
    const payment = await verifyPaystack(reference);
    if (payment.status !== 'success' || payment.reference !== reference) return new Response('Invalid payment', { status: 400 });
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false },
    });
    const { data: order, error: orderError } = await admin.from('book_orders').select('*')
      .eq('paystack_reference', reference).maybeSingle();
    if (orderError) throw orderError;
    if (!order) return new Response('Unknown order', { status: 404 });
    if (payment.amount !== order.amount_minor || payment.currency !== order.currency ||
      payment.customer.email.toLowerCase() !== order.buyer_email.toLowerCase()) {
      return new Response('Payment details do not match order', { status: 400 });
    }
    if (order.status === 'pending') {
      const { error } = await admin.from('book_orders').update({
        status: 'paid',
        paid_at: new Date().toISOString(),
      }).eq('id', order.id).eq('status', 'pending');
      if (error) throw error;
    }
    const { data: paidOrder, error: paidError } = await admin.from('book_orders').select('*').eq('id', order.id).single();
    if (paidError) throw paidError;
    if (paidOrder.status === 'paid' && !paidOrder.delivery_email_sent_at) await deliverOrderEmail(admin, paidOrder);
    return new Response('Accepted', { status: 200 });
  } catch (error) {
    console.error('Paystack webhook processing failed:', error);
    return new Response('Webhook processing failed', { status: 500 });
  }
});

async function hmacSha512(secret: string, value: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(value));
  return [...new Uint8Array(signature)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}
