import { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

export interface VerifiedPaystackTransaction {
  status: string;
  reference: string;
  amount: number;
  currency: string;
  customer: { email: string };
}

export async function verifyPaystack(reference: string): Promise<VerifiedPaystackTransaction> {
  const secret = Deno.env.get('PAYSTACK_SECRET_KEY');
  if (!secret) throw new Error('Payment provider is not configured.');
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  if (!response.ok) throw new Error('Unable to verify payment with the provider.');
  const payload = await response.json();
  if (!payload.status || !payload.data) throw new Error('Payment verification returned an invalid response.');
  return payload.data as VerifiedPaystackTransaction;
}

export async function deliverOrderEmail(
  supabase: SupabaseClient,
  order: { id: string; buyer_email: string; content_id: string; delivery_email_sent_at: string | null; delivery_email_claimed_at?: string | null },
): Promise<void> {
  if (order.delivery_email_sent_at) return;
  const staleClaim = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const claimedAt = new Date().toISOString();
  const { data: claim, error: claimError } = await supabase.from('book_orders')
    .update({ delivery_email_claimed_at: claimedAt })
    .eq('id', order.id)
    .is('delivery_email_sent_at', null)
    .or(`delivery_email_claimed_at.is.null,delivery_email_claimed_at.lt.${staleClaim}`)
    .select('id')
    .maybeSingle();
  if (claimError) throw claimError;
  if (!claim) return;
  try {
  const { data: book, error: bookError } = await supabase.from('content_entries')
    .select('title,product_media_id').eq('id', order.content_id).single();
  if (bookError || !book?.product_media_id) throw new Error('Paid book record is missing its digital product.');
  const { data: media, error: mediaError } = await supabase.from('media')
    .select('bucket,object_path,is_private').eq('id', book.product_media_id).single();
  if (mediaError || media.bucket !== 'digital-products' || !media.is_private) {
    throw new Error('The purchased file is not stored as a private digital product.');
  }
  const { data: signed, error: signError } = await supabase.storage
    .from('digital-products').createSignedUrl(media.object_path, 86400);
  if (signError) throw signError;
  const apiKey = Deno.env.get('BREVO_API_KEY');
  const senderEmail = Deno.env.get('BREVO_SENDER_EMAIL');
  if (!apiKey || !senderEmail) throw new Error('Transactional email delivery is not configured.');
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': apiKey, 'content-type': 'application/json' },
    body: JSON.stringify({
      sender: { email: senderEmail, name: 'MarvicSpringville' },
      to: [{ email: order.buyer_email }],
      subject: `Your digital book: ${book.title}`,
      textContent: `Your payment is confirmed. Download your book using this private link (available for 24 hours): ${signed.signedUrl}`,
      htmlContent: `<p>Your payment is confirmed.</p><p><a href="${signed.signedUrl}">Download ${escapeHtml(book.title)}</a></p><p>This private link expires in 24 hours. If it expires, sign in and request the download again.</p>`,
    }),
  });
  if (!response.ok) throw new Error('The transactional email provider rejected the delivery request.');
  const { error: updateError } = await supabase.from('book_orders')
    .update({
      delivery_email_sent_at: new Date().toISOString(),
      delivery_email_claimed_at: null,
    })
    .eq('id', order.id).is('delivery_email_sent_at', null);
  if (updateError) throw updateError;
  } catch (error) {
    const { error: releaseError } = await supabase.from('book_orders')
      .update({ delivery_email_claimed_at: null })
      .eq('id', order.id).eq('delivery_email_claimed_at', claimedAt);
    if (releaseError) console.error('Unable to release failed email delivery claim:', releaseError);
    throw error;
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] ?? character);
}
