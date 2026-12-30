// Email bodies. Subjects and attachment names live in mailer.ts and stay neutral.
// Each email starts with a hidden preview line, so inbox previews show "Your download links are inside"
// rather than the first words of the body.

import { escapeHtml } from './mailer.ts';

export const GIVE_ONE_MESSAGE = 'Buy one, give one. Your ₦5,000 also funds a free copy for a patient.';

const DIRECTORY_NOTE =
  'The <strong>Clinic Referral Directory</strong> lists 829 clinics across 33 states and the FCT that you can contact for HIV testing, treatment and support. It opens on any phone: tap your state to jump to it, and tap a number to call.';

function layout(params: { heading: string; body: string; footer: string }): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Your ebook</title></head>
<body style="margin:0;padding:0;background:#f7f5ef;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#241f1b;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your download links are inside.&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f5ef;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #e5ded1;border-radius:12px;overflow:hidden;">
        <tr><td style="background:#310607;padding:24px 32px;color:#ffffff;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#d8c28d;margin-bottom:6px;">MarvicSpringville</div>
          <div style="font-family:Georgia,serif;font-size:24px;line-height:1.25;color:#ffffff;">${params.heading}</div>
        </td></tr>
        <tr><td style="padding:32px;">${params.body}</td></tr>
        <tr><td style="background:#f2ede2;padding:20px 32px;font-size:12px;line-height:1.6;color:#6d655b;">${params.footer}</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

const p = (html: string, style = 'margin:0 0 16px;font-size:16px;line-height:1.72;color:#3c3630;') => `<p style="${style}">${html}</p>`;

function downloadButtons(downloadUrl: string, guideUrl: string, linkNote: string): string {
  return `${p("Can't open the attachments? Use these download buttons instead:", 'margin:0 0 8px;font-size:15px;line-height:1.7;color:#3c3630;')}
          <p style="margin:16px 0 24px;">
            <a href="${escapeHtml(downloadUrl)}" style="display:inline-block;margin:0 8px 8px 0;padding:14px 24px;border-radius:999px;background:#4a0809;color:#ffffff;font-weight:700;text-decoration:none;">Download your ebook (PDF)</a>
            ${guideUrl ? `<a href="${escapeHtml(guideUrl)}" style="display:inline-block;margin:0 8px 8px 0;padding:13px 23px;border-radius:999px;border:1px solid #4a0809;color:#4a0809;font-weight:700;text-decoration:none;">Download the Clinic Referral Directory</a>` : ''}
          </p>
          ${p(linkNote, 'margin:0 0 16px;font-size:14px;line-height:1.65;color:#625b52;')}`;
}

const signOff = `<div style="margin-top:28px;padding-top:20px;border-top:1px solid #ebe5d9;">
            <p style="margin:0;font-family:Georgia,serif;font-size:16px;color:#241f1b;">With hope and compassion,</p>
            <p style="margin:4px 0 0;font-size:14px;color:#625b52;">Dr. Maryann Lawani &amp; the MarvicSpringville team</p>
          </div>`;

export function buyerEmailHtml(params: {
  name: string;
  reference: string;
  downloadUrl: string;
  guideUrl: string;
  /** Standard ₦5,000 orders fund a copy; legacy orders do not. */
  giveOne: boolean;
  siteUrl: string;
}): string {
  const greeting = params.name ? `Dear ${escapeHtml(params.name.split(' ')[0])},` : 'Hello,';
  const body = `
          ${p(greeting)}
          ${p(`Thank you for your purchase. <strong>Your ebook is attached to this email as a PDF${params.guideUrl ? ', together with your free Clinic Referral Directory (PDF)' : ''}.</strong> Open the attachment to start reading, and save it to your phone or computer so it is always with you.`)}
          ${params.giveOne ? p(`<strong>${GIVE_ONE_MESSAGE}</strong>`, 'margin:0 0 16px;padding:14px 16px;border-radius:8px;background:#f7efe0;font-size:15px;line-height:1.6;color:#3c3630;') : ''}
          ${params.guideUrl ? p(DIRECTORY_NOTE) : ''}
          ${downloadButtons(params.downloadUrl, params.guideUrl, 'The download buttons work for 7 days. Keep this email: if you ever lose the ebook, reply with your payment reference and we will send it again.')}
          ${p(`Payment reference: <code>${escapeHtml(params.reference)}</code>`, 'margin:0 0 16px;font-size:13px;color:#7a7268;')}
          ${signOff}`;
  return layout({
    heading: 'Your ebook is here',
    body,
    footer: `<p style="margin:0;">You are receiving this email because you bought an ebook at <a href="${escapeHtml(params.siteUrl)}" style="color:#4a0809;">MarvicSpringville</a>.</p>`,
  });
}

export function patientEmailHtml(params: { downloadUrl: string; guideUrl: string; siteUrl: string }): string {
  const body = `
          ${p('Hello,')}
          ${p(`<strong>Here is your free ebook, attached as a PDF${params.guideUrl ? ', together with the Clinic Referral Directory (PDF)' : ''}.</strong> It was paid for by another reader or a sponsor, so there is nothing to pay. Save it to your phone or computer so it is always with you.`)}
          ${params.guideUrl ? p(DIRECTORY_NOTE) : ''}
          ${downloadButtons(params.downloadUrl, params.guideUrl, 'The download buttons work for 7 days.')}
          ${signOff}`;
  return layout({
    heading: 'Your free ebook is here',
    body,
    footer: `<p style="margin:0;">You are receiving this email because this address was entered with a code at <a href="${escapeHtml(params.siteUrl)}" style="color:#4a0809;">MarvicSpringville</a>. We have not added you to any mailing list, and we delete your email address once this message has been sent.</p>`,
  });
}

export function sponsorEnquiryEmailHtml(e: {
  organisation: string;
  contactName: string;
  email: string;
  copies: number;
  message: string;
}): string {
  const row = (label: string, value: string) =>
    `<tr><td style="padding:6px 12px 6px 0;color:#625b52;vertical-align:top;">${label}</td><td style="padding:6px 0;">${value}</td></tr>`;
  const body = `
          ${p('A new sponsor enquiry came in through the website. Reply to this email to answer them directly.')}
          <table role="presentation" style="font-size:15px;line-height:1.5;color:#241f1b;border-collapse:collapse;">
            ${row('Organisation', escapeHtml(e.organisation))}
            ${row('Contact', escapeHtml(e.contactName))}
            ${row('Email', escapeHtml(e.email))}
            ${row('Copies', `${e.copies} (₦${(e.copies * 5000).toLocaleString('en-NG')})`)}
            ${row('Message', escapeHtml(e.message || '(none)').replace(/\n/g, '<br>'))}
          </table>`;
  return layout({ heading: 'Sponsor enquiry', body, footer: '<p style="margin:0;">Sent from the sponsor form at MarvicSpringville.</p>' });
}
