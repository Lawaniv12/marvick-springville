import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, isAllowedOrigin, jsonResponse } from '../_shared/http.ts';
import { deliverOrderEmail, verifyPaystack } from '../_shared/payments.ts';

Deno.serve(async request => {
  const siteUrl = Deno.env.get('SITE_URL') ?? '';
  const headers = corsHeaders(request.headers.get('origin'), siteUrl);
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST' || !isAllowedOrigin(request, siteUrl)) {
    return jsonResponse({ error: 'Request not allowed.' }, 403, headers);
  }
  try {
    const authorization = request.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) return jsonResponse({ error: 'Sign in is required.' }, 401, headers);
    const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return jsonResponse({ error: 'Sign in is required.' }, 401, headers);
    const body = await request.json();
    const reference = typeof body.reference === 'string' ? body.reference : '';
    if (!/^MSBOOK-[0-9a-f-]{36}$/i.test(reference)) return jsonResponse({ error: 'Invalid payment reference.' }, 400, headers);

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false },
    });
    const { data: order, error: orderError } = await admin.from('book_orders').select('*')
      .eq('paystack_reference', reference).eq('user_id', userData.user.id).maybeSingle();
    if (orderError || !order) return jsonResponse({ error: 'Order not found.' }, 404, headers);

    const payment = await verifyPaystack(reference);
    if (payment.status !== 'success' || payment.reference !== reference ||
      payment.amount !== order.amount_minor || payment.currency !== order.currency ||
      payment.customer.email.toLowerCase() !== order.buyer_email.toLowerCase()) {
      return jsonResponse({ error: 'Payment has not been verified.' }, 402, headers);
    }

    let paidOrder = order;
    if (order.status === 'pending') {
      const { data, error } = await admin.from('book_orders').update({
        status: 'paid',
        paid_at: new Date().toISOString(),
      }).eq('id', order.id).eq('status', 'pending').select('*').maybeSingle();
      if (error) throw error;
      if (data) paidOrder = data;
      else {
        const { data: refreshed, error: refreshError } = await admin.from('book_orders').select('*').eq('id', order.id).single();
        if (refreshError) throw refreshError;
        paidOrder = refreshed;
      }
    }
    if (paidOrder.status !== 'paid') return jsonResponse({ error: 'Order is not paid.' }, 402, headers);

    const { data: book, error: bookError } = await admin.from('content_entries')
      .select('product_media_id').eq('id', paidOrder.content_id).single();
    if (bookError || !book.product_media_id) throw new Error('Purchased file is unavailable.');
    const { data: media, error: mediaError } = await admin.from('media')
      .select('bucket,object_path,is_private').eq('id', book.product_media_id).single();
    if (mediaError || media.bucket !== 'digital-products' || !media.is_private) {
      throw new Error('Purchased file is not configured for private delivery.');
    }
    const { data: signedUrl, error: signedError } = await admin.storage.from('digital-products')
      .createSignedUrl(media.object_path, 900);
    if (signedError) throw signedError;
    try {
      await deliverOrderEmail(admin, paidOrder);
    } catch (deliveryError) {
      console.error('Paid order email delivery failed:', deliveryError);
    }
    return jsonResponse({ download_url: signedUrl.signedUrl }, 200, headers);
  } catch (error) {
    console.error('Book payment verification failed:', error);
    return jsonResponse({ error: error instanceof Error ? error.message : 'Payment verification failed.' }, 500, headers);
  }
});
