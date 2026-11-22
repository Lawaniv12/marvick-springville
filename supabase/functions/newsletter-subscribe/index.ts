import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, isAllowedOrigin, jsonResponse } from '../_shared/http.ts';

Deno.serve(async request => {
  const siteUrl = Deno.env.get('SITE_URL') ?? '';
  const headers = corsHeaders(request.headers.get('origin'), siteUrl);
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST' || !isAllowedOrigin(request, siteUrl)) {
    return jsonResponse({ error: 'Request not allowed.' }, 403, headers);
  }
  try {
    const body = await request.json();
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || body.consent !== true || body.source !== 'website') {
      return jsonResponse({ error: 'Valid email and explicit consent are required.' }, 400, headers);
    }
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
    const rateLimitSecret = Deno.env.get('RATE_LIMIT_SECRET');
    if (!rateLimitSecret) throw new Error('Subscription abuse protection is not configured.');
    const fingerprint = await hmacSha256(rateLimitSecret, ip);
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    );
    const { data: allowed, error: limitError } = await supabase.rpc('consume_edge_rate_limit', {
      p_fingerprint: fingerprint,
      p_max_requests: 5,
      p_window_seconds: 3600,
    });
    if (limitError) throw new Error('Unable to apply subscription abuse protection.');
    if (!allowed) return jsonResponse({ error: 'Please wait before trying again.' }, 429, headers);

    const now = new Date().toISOString();
    const { error: saveError } = await supabase.from('newsletter_subscribers').upsert({
      email,
      consent_at: now,
      consent_source: 'website',
      status: 'pending',
    }, { onConflict: 'email' });
    if (saveError) throw new Error('Unable to save newsletter subscription.');

    const apiKey = Deno.env.get('BREVO_API_KEY');
    const listId = Number(Deno.env.get('BREVO_LIST_ID'));
    if (!apiKey || !Number.isInteger(listId) || listId <= 0) throw new Error('Newsletter delivery is not configured.');
    const response = await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({ email, listIds: [listId], updateEnabled: true }),
    });
    if (!response.ok && response.status !== 204) throw new Error('Newsletter provider rejected the subscription.');
    const { error: statusError } = await supabase.from('newsletter_subscribers')
      .update({ status: 'active' }).eq('email', email);
    if (statusError) throw new Error('Unable to update subscription status.');
    return jsonResponse({ subscribed: true }, 200, headers);
  } catch (error) {
    console.error('Newsletter subscription request failed:', error);
    return jsonResponse({ error: 'Subscription could not be completed.' }, 500, headers);
  }
});

async function hmacSha256(secret: string, value: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = await crypto.subtle.sign('HMAC', key, encoder.encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}
