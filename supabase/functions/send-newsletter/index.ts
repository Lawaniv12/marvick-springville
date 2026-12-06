import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface SendPayload {
  campaignId?: string;
  mode?: 'test' | 'campaign';
  testEmail?: string;
  subject?: string;
  previewText?: string;
  body?: string;
}

const DEFAULT_FROM_NAME = 'MarvicSpringville';
const DEFAULT_FROM_EMAIL = 'onboarding@resend.dev';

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

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Keep this syntax in sync with src/app/core/utils/newsletter-format.ts (the Studio preview).
const IMAGE_LINE = /^!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)$/;
const LINK = /\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/g;

function formatInline(text: string): string {
  return escapeHtml(text)
    .replace(LINK, (_m, label: string, url: string) =>
      `<a href="${url}" target="_blank" rel="noopener" style="color:#4a0809;text-decoration:underline;">${label}</a>`)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

function renderBodyHtml(rawBody: string): string {
  const blocks = rawBody
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map(b => b.trim())
    .filter(Boolean);

  return blocks
    .map(block => {
      const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
      if (lines.every(l => IMAGE_LINE.test(l))) {
        return lines
          .map(line => {
            const [, alt, url] = line.match(IMAGE_LINE) ?? [];
            return `<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" width="536" style="display:block;width:100%;max-width:536px;height:auto;margin:0 0 18px;border:0;border-radius:8px;">`;
          })
          .join('');
      }
      if (lines.every(l => l.startsWith('- ') || l.startsWith('* '))) {
        const items = lines
          .map(l => `<li style="margin:0 0 8px;">${formatInline(l.slice(2).trim())}</li>`)
          .join('');
        return `<ul style="margin:0 0 18px;padding-left:20px;color:#3c3630;font-size:16px;line-height:1.7;">${items}</ul>`;
      }
      if (block.startsWith('## ')) {
        return `<h2 style="margin:24px 0 10px;font-family:Georgia,serif;font-size:24px;font-weight:400;line-height:1.25;color:#241f1b;">${formatInline(block.slice(3).trim())}</h2>`;
      }
      if (block.startsWith('> ')) {
        const quote = lines.map(l => formatInline(l.replace(/^>\s?/, ''))).join('<br>');
        return `<blockquote style="margin:20px 0;padding:14px 18px;border-left:3px solid #4a0809;background:#f7f5ef;font-family:Georgia,serif;font-size:18px;line-height:1.5;color:#310607;">${quote}</blockquote>`;
      }
      return `<p style="margin:0 0 16px;color:#3c3630;font-size:16px;line-height:1.72;">${lines.map(formatInline).join('<br>')}</p>`;
    })
    .join('');
}

function buildEmailHtml(params: {
  subject: string;
  previewText: string;
  body: string;
  unsubscribeUrl: string;
  siteUrl: string;
}): string {
  const renderedBody = renderBodyHtml(params.body);
  const preheader = params.previewText
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(params.previewText)}</div>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(params.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f7f5ef;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#241f1b;">
  ${preheader}
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f5ef;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #e5ded1;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background:#310607;padding:24px 32px;color:#ffffff;">
              <div style="font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#d8c28d;margin-bottom:6px;">
                MarvicSpringville
              </div>
              <div style="font-family:Georgia,serif;font-size:24px;line-height:1.25;font-weight:400;color:#ffffff;">
                ${escapeHtml(params.subject)}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${renderedBody}
              <div style="margin-top:28px;padding-top:20px;border-top:1px solid #ebe5d9;">
                <p style="margin:0;font-family:Georgia,serif;font-size:16px;color:#241f1b;">With care,</p>
                <p style="margin:4px 0 0;font-size:14px;color:#625b52;">Dr. Maryann Lawani &amp; the MarvicSpringville team</p>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#f2ede2;padding:20px 32px;font-size:12px;line-height:1.6;color:#6d655b;">
              <p style="margin:0 0 6px;">You are receiving this email because you joined the MarvicSpringville reader list.</p>
              <p style="margin:0;">
                <a href="${escapeHtml(params.siteUrl)}" style="color:#4a0809;text-decoration:underline;">Visit MarvicSpringville</a>
                &nbsp;·&nbsp;
                <a href="${escapeHtml(params.unsubscribeUrl)}" style="color:#4a0809;text-decoration:underline;">Unsubscribe</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

Deno.serve(async request => {
  const headers = corsHeaders(request.headers.get('origin'));
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, headers);

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const resendKey = Deno.env.get('RESEND_API_KEY') ?? '';
    const fromName = Deno.env.get('NEWSLETTER_FROM_NAME') ?? DEFAULT_FROM_NAME;
    const fromEmail = Deno.env.get('NEWSLETTER_FROM_EMAIL') ?? DEFAULT_FROM_EMAIL;
    const siteUrl = (Deno.env.get('SITE_URL') ?? 'https://www.marvicspringville.com').replace(/\/$/, '');

    if (!supabaseUrl || !serviceKey || !resendKey) {
      return json({ error: 'Server secrets (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY) are missing.' }, 500, headers);
    }

    const authHeader = request.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return json({ error: 'Authentication required.' }, 401, headers);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user?.email) {
      return json({ error: 'Invalid or expired session.' }, 401, headers);
    }

    const adminClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const { data: adminRow } = await adminClient
      .from('newsletter_admins')
      .select('email')
      .ilike('email', userData.user.email)
      .maybeSingle();

    if (!adminRow) {
      return json({ error: 'Your account is not listed in newsletter_admins.' }, 403, headers);
    }

    const payload = (await request.json()) as SendPayload;
    const mode = payload.mode === 'test' ? 'test' : 'campaign';

    let subject = payload.subject?.trim() ?? '';
    let previewText = payload.previewText?.trim() ?? '';
    let body = payload.body?.trim() ?? '';

    if (payload.campaignId && (!subject || !body)) {
      const { data: campaign, error: campErr } = await adminClient
        .from('newsletter_campaigns')
        .select('id, subject, preview_text, body')
        .eq('id', payload.campaignId)
        .single();
      if (campErr || !campaign) {
        return json({ error: 'Campaign not found.' }, 404, headers);
      }
      subject = campaign.subject;
      previewText = campaign.preview_text ?? '';
      body = campaign.body;
    }

    if (!subject || !body) {
      return json({ error: 'Subject and body are required.' }, 400, headers);
    }

    const fromHeader = `${fromName} <${fromEmail}>`;

    if (mode === 'test') {
      const targetEmail = (payload.testEmail?.trim() || userData.user.email).toLowerCase();
      const html = buildEmailHtml({
        subject: `[TEST] ${subject}`,
        previewText,
        body,
        unsubscribeUrl: `${siteUrl}/unsubscribe`,
        siteUrl,
      });

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromHeader,
          to: [targetEmail],
          subject: `[TEST] ${subject}`,
          html,
          text: body,
        }),
      });

      if (!res.ok) {
        const detail = await res.text();
        return json({ error: `Resend rejected test email: ${detail}` }, 502, headers);
      }

      return json({ ok: true, mode: 'test', recipientCount: 1, to: targetEmail }, 200, headers);
    }

    const { data: subscribers, error: subErr } = await adminClient
      .from('newsletter_subscribers')
      .select('id, email, unsubscribe_token')
      .eq('status', 'active');

    if (subErr) {
      return json({ error: 'Could not load active subscribers.' }, 500, headers);
    }
    if (!subscribers || subscribers.length === 0) {
      return json({ error: 'There are no active subscribers to send to yet.' }, 400, headers);
    }

    const batchSize = 100;
    let sentCount = 0;

    for (let i = 0; i < subscribers.length; i += batchSize) {
      const chunk = subscribers.slice(i, i + batchSize);
      const messages = chunk.map(sub => {
        const unsubscribeUrl = `${siteUrl}/unsubscribe?token=${encodeURIComponent(sub.unsubscribe_token)}`;
        return {
          from: fromHeader,
          to: [sub.email],
          subject,
          html: buildEmailHtml({ subject, previewText, body, unsubscribeUrl, siteUrl }),
          text: `${body}\n\n---\nUnsubscribe: ${unsubscribeUrl}`,
          headers: {
            'List-Unsubscribe': `<${unsubscribeUrl}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          },
        };
      });

      const res = await fetch('https://api.resend.com/emails/batch', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(messages),
      });

      if (!res.ok) {
        const detail = await res.text();
        if (payload.campaignId) {
          await adminClient
            .from('newsletter_campaigns')
            .update({ status: 'failed', error_message: detail.slice(0, 500) })
            .eq('id', payload.campaignId);
        }
        return json({ error: `Resend batch send failed: ${detail}` }, 502, headers);
      }

      sentCount += chunk.length;
    }

    if (payload.campaignId) {
      await adminClient
        .from('newsletter_campaigns')
        .update({
          subject,
          preview_text: previewText,
          body,
          status: 'sent',
          recipient_count: sentCount,
          error_message: null,
          sent_by: userData.user.id,
          sent_at: new Date().toISOString(),
        })
        .eq('id', payload.campaignId);
    } else {
      await adminClient.from('newsletter_campaigns').insert({
        subject,
        preview_text: previewText,
        body,
        status: 'sent',
        recipient_count: sentCount,
        sent_by: userData.user.id,
        sent_at: new Date().toISOString(),
      });
    }

    return json({ ok: true, mode: 'campaign', recipientCount: sentCount }, 200, headers);
  } catch (err) {
    console.error('send-newsletter error:', err);
    return json({ error: err instanceof Error ? err.message : 'Unexpected server error.' }, 500, headers);
  }
});
