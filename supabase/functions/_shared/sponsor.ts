// Server-side validation for the sponsor enquiry form (see sponsor.test.ts).

import { isEmail } from './http.ts';

export const SPONSOR_MIN_FORM_MS = 3000; // a person takes longer than 3 seconds to fill the form in

export interface SponsorEnquiry {
  organisation: string;
  contactName: string;
  email: string;
  copies: number;
  message: string;
}

export type SponsorCheck =
  | { kind: 'ok'; enquiry: SponsorEnquiry }
  | { kind: 'spam' }
  | { kind: 'invalid'; message: string };

const clean = (value: unknown, max: number) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max + 1);

export function validateSponsorEnquiry(body: Record<string, unknown>, nowMs: number): SponsorCheck {
  // Honeypot: a field people never see. Anything in it means a bot.
  if (String(body.website ?? '').trim() !== '') return { kind: 'spam' };
  const startedAt = Number(body.startedAt);
  if (!Number.isFinite(startedAt) || nowMs - startedAt < SPONSOR_MIN_FORM_MS || nowMs - startedAt > 24 * 60 * 60 * 1000) {
    return { kind: 'spam' };
  }

  const organisation = clean(body.organisation, 200);
  const contactName = clean(body.contactName, 120);
  const email = String(body.email ?? '').trim().toLowerCase();
  const copies = Number(body.copies);
  const message = String(body.message ?? '').trim().replace(/\r\n/g, '\n').slice(0, 2001);

  if (organisation.length < 2 || organisation.length > 200) return { kind: 'invalid', message: 'Please enter your organisation’s name.' };
  if (contactName.length < 2 || contactName.length > 120) return { kind: 'invalid', message: 'Please enter a contact name.' };
  if (!isEmail(email)) return { kind: 'invalid', message: 'Please enter a valid email address.' };
  if (!Number.isInteger(copies) || copies < 1 || copies > 100000) return { kind: 'invalid', message: 'Please enter how many copies, from 1 to 100,000.' };
  if (message.length > 2000) return { kind: 'invalid', message: 'Please keep your message under 2,000 characters.' };

  return { kind: 'ok', enquiry: { organisation, contactName, email, copies, message } };
}
