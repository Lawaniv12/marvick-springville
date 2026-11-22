import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, isAllowedOrigin, jsonResponse } from '../_shared/http.ts';

Deno.serve(async request => {
  const siteUrl = Deno.env.get('SITE_URL') ?? '';
  const headers = corsHeaders(request.headers.get('origin'), siteUrl);
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST' || !isAllowedOrigin(request, siteUrl)) {
    return jsonResponse({ error: 'Request not allowed.' }, 403, headers);
  }
  let admin: ReturnType<typeof createClient> | null = null;
  let pendingReference = '';
  try {
    const token = request.headers.get('Authorization');
    if (!token?.startsWith('Bearer ')) return jsonResponse({ error: 'Sign in is required.' }, 401, headers);
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: token } },
      auth: { persistSession: false },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user?.email || !userData.user.email_confirmed_at) {
      return jsonResponse({ error: 'Sign in with a verified account email to purchase.' }, 401, headers);
    }

    const body = await request.json();
    const slug = typeof body.slug === 'string' ? body.slug : '';
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return jsonResponse({ error: 'Invalid product.' }, 400, headers);
    const expectedCallback = `${siteUrl.replace(/\/$/, '')}/orders/verify`;
    if (body.callback_url !== expectedCallback) return jsonResponse({ error: 'Invalid checkout return URL.' }, 400, headers);

    admin = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false },
    });
    const { data: book, error: bookError } = await admin.from('content_entries')
      .select('id,slug,title,price_minor,product_media_id')
      .eq('slug', slug).eq('kind', 'book').eq('status', 'published')
      .lte('published_at', new Date().toISOString()).single();
    if (bookError || !book?.price_minor || !book.product_media_id) {
      return jsonResponse({ error: 'This digital product is unavailable.' }, 404, headers);
    }
    const { data: productFile, error: fileError } = await admin.from('media')
      .select('bucket,mime_type,is_private').eq('id', book.product_media_id).single();
    if (fileError || productFile.bucket !== 'digital-products' || productFile.mime_type !== 'application/pdf' || !productFile.is_private) {
      return jsonResponse({ error: 'The digital product is not configured for secure delivery.' }, 503, headers);
    }

    const reference = `MSBOOK-${crypto.randomUUID()}`;
    pendingReference = reference;
    const { error: orderError } = await admin.from('book_orders').insert({
      user_id: userData.user.id,
      content_id: book.id,
      buyer_email: userData.user.email.toLowerCase(),
      amount_minor: book.price_minor,
      currency: 'NGN',
      paystack_reference: reference,
      status: 'pending',
    });
    if (orderError) throw new Error('Unable to create the order.');

    const secret = Deno.env.get('PAYSTACK_SECRET_KEY');
    if (!secret) throw new Error('Payment provider is not configured.');
    const paymentResponse = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userData.user.email,
        amount: book.price_minor,
        currency: 'NGN',
        reference,
        callback_url: expectedCallback,
        metadata: { order_id: reference, product: book.slug },
      }),
    });
    const payment = await paymentResponse.json();
    if (!paymentResponse.ok || !payment.status || !payment.data?.authorization_url) {
      await admin.from('book_orders').update({ status: 'failed' }).eq('paystack_reference', reference);
      throw new Error('Payment provider could not initialize checkout.');
    }
    return jsonResponse({ authorization_url: payment.data.authorization_url, reference }, 200, headers);
  } catch (error) {
    if (admin && pendingReference) {
      const { error: updateError } = await admin.from('book_orders')
        .update({ status: 'failed' }).eq('paystack_reference', pendingReference).eq('status', 'pending');
      if (updateError) console.error('Unable to close failed book order:', updateError);
    }
    console.error('Book checkout initialization failed:', error);
    return jsonResponse({ error: error instanceof Error ? error.message : 'Checkout could not be started.' }, 500, headers);
  }
});
