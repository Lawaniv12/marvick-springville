import { BOOK_CURRENCY, BOOK_PRICE_KOBO, BOOK_REFERENCE_PREFIX } from '../_shared/pricing.ts';
import { adminClient } from '../_shared/deps.ts';
import { ConfigError, serverEnv } from '../_shared/env.ts';
import { clientKey, corsHeaders, isEmail, json, readJson } from '../_shared/http.ts';

// Starts a checkout. The server, not the browser, decides the amount:
//   1. stores a pending order with the expected amount (book_checkouts)
//   2. asks Paystack to initialise a transaction for exactly that amount (split with an affiliate if any)
//   3. returns Paystack's access code, which the browser opens with Paystack's inline checkout
// deliver-book and paystack-webhook later check the payment against the stored amount.

function newReference(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const random = Array.from(bytes, b => b.toString(36).padStart(2, '0')).join('').slice(0, 10).toUpperCase();
  return `${BOOK_REFERENCE_PREFIX}-${Date.now()}-${random}`;
}

Deno.serve(async request => {
  const headers = corsHeaders(request.headers.get('origin'));
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, headers);

  try {
    const env = serverEnv();
    const db = adminClient(env);
    const body = await readJson(request);
    const email = String(body.email ?? '').trim().toLowerCase();
    const name = String(body.name ?? '').trim().replace(/\s+/g, ' ');
    const phone = String(body.phone ?? '').trim();
    const affiliateCode = String(body.affiliate ?? '').trim().toLowerCase();

    if (!isEmail(email)) return json({ error: 'Please enter a valid email address.' }, 400, headers);
    if (name.length < 2 || name.length > 120) return json({ error: 'Please enter your name.' }, 400, headers);
    if (phone && !/^[+0-9 ()-]{7,20}$/.test(phone)) return json({ error: 'Please check your phone number.' }, 400, headers);

    const { data: allowed, error: limitError } = await db.rpc('give_one_rate_limit', {
      p_bucket: 'checkout',
      p_key: clientKey(request),
      p_max: 20,
      p_window_seconds: 900,
    });
    if (limitError) throw limitError;
    if (!allowed) return json({ error: 'Too many attempts. Please wait a few minutes and try again.' }, 429, headers);

    // Affiliate split, worked out on the server from the affiliate's stored commission.
    let affiliate: { code: string; subaccount_code: string; commission_percent: number } | null = null;
    if (/^[a-z0-9-]{2,40}$/.test(affiliateCode)) {
      const { data } = await db
        .from('affiliates')
        .select('code, subaccount_code, commission_percent')
        .eq('code', affiliateCode)
        .eq('active', true)
        .maybeSingle();
      affiliate = data;
    }

    const reference = newReference();
    const { error: insertError } = await db.from('book_checkouts').insert({
      reference,
      email,
      name,
      phone,
      expected_amount_kobo: BOOK_PRICE_KOBO,
      currency: BOOK_CURRENCY,
      affiliate_code: affiliate?.code ?? null,
    });
    if (insertError) throw insertError;

    const commission = affiliate ? Math.round(BOOK_PRICE_KOBO * Number(affiliate.commission_percent) / 100) : 0;
    const res = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.paystackKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        amount: String(BOOK_PRICE_KOBO),
        currency: BOOK_CURRENCY,
        reference,
        // Neutral metadata: nothing about the book or its subject.
        metadata: {
          checkout: 'ebook',
          custom_fields: [
            { display_name: 'Name', variable_name: 'customer_name', value: name },
            ...(phone ? [{ display_name: 'Phone', variable_name: 'phone', value: phone }] : []),
          ],
        },
        ...(affiliate
          ? { subaccount: affiliate.subaccount_code, bearer: 'account', transaction_charge: BOOK_PRICE_KOBO - commission }
          : {}),
      }),
    });
    const paystack = (await res.json().catch(() => ({}))) as { status?: boolean; data?: { access_code?: string } };
    if (!res.ok || !paystack.status || !paystack.data?.access_code) {
      console.error('Paystack initialise failed with status', res.status);
      return json({ error: 'Secure checkout could not start right now. Please try again in a moment.' }, 502, headers);
    }

    return json({ reference, accessCode: paystack.data.access_code, amountKobo: BOOK_PRICE_KOBO }, 200, headers);
  } catch (err) {
    if (err instanceof ConfigError) console.error('create-book-order is not configured', err.message);
    else console.error('create-book-order failed', (err as Error)?.message);
    return json({ error: 'Secure checkout could not start right now. Please try again in a moment.' }, 500, headers);
  }
});
