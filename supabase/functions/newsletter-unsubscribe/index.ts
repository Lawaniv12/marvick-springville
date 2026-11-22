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
    const authorization = request.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) return jsonResponse({ error: 'Sign in is required.' }, 401, headers);
    const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    const role = userData.user?.app_metadata['role'];
    if (userError || !userData.user || !['admin', 'editor'].includes(role)) {
      return jsonResponse({ error: 'CMS access is required.' }, 403, headers);
    }
    const body = await request.json();
    const id = typeof body.id === 'string' ? body.id : '';
    if (!/^[0-9a-f-]{36}$/i.test(id)) return jsonResponse({ error: 'Invalid subscriber.' }, 400, headers);

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false },
    });
    const { data: subscriber, error: lookupError } = await admin.from('newsletter_subscribers')
      .select('id,email,status').eq('id', id).single();
    if (lookupError) throw lookupError;
    const apiKey = Deno.env.get('BREVO_API_KEY');
    const listId = Number(Deno.env.get('BREVO_LIST_ID'));
    if (!apiKey || !Number.isInteger(listId) || listId <= 0) throw new Error('Newsletter provider is not configured.');
    const response = await fetch(`https://api.brevo.com/v3/contacts/${encodeURIComponent(subscriber.email)}`, {
      method: 'PUT',
      headers: { 'api-key': apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({ unlinkListIds: [listId] }),
    });
    if (!response.ok && response.status !== 204) throw new Error('Newsletter provider rejected the unsubscribe request.');
    const { error: updateError } = await admin.from('newsletter_subscribers')
      .update({ status: 'unsubscribed' }).eq('id', subscriber.id);
    if (updateError) throw updateError;
    return jsonResponse({ unsubscribed: true }, 200, headers);
  } catch (error) {
    console.error('Newsletter unsubscribe failed:', error);
    return jsonResponse({ error: 'Unable to unsubscribe this contact.' }, 500, headers);
  }
});
