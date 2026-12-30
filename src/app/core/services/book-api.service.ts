import { Injectable } from '@angular/core';
import { SUPABASE_CONFIG } from '../config/supabase.config';

/**
 * Calls the book's Supabase Edge Functions. Emails and codes always travel in POST bodies, never in URLs,
 * and nothing here is sent to analytics or logged.
 */
@Injectable({ providedIn: 'root' })
export class BookApiService {
  private async post<T>(path: string, body: unknown): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
    const res = await fetch(`${SUPABASE_CONFIG.url}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_CONFIG.anonKey,
        Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
      },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    return { ok: res.ok, status: res.status, data };
  }

  /** Starts a checkout: the server stores the order and decides the amount. */
  async createOrder(input: { name: string; email: string; phone: string; affiliate: string | null }) {
    const { ok, data } = await this.post<{ reference?: string; accessCode?: string }>('/functions/v1/create-book-order', input);
    if (!ok || !data.reference || !data.accessCode) {
      throw new Error(data.error || 'Secure checkout could not start right now. Please try again in a moment.');
    }
    return { reference: data.reference, accessCode: data.accessCode };
  }

  async deliver(reference: string) {
    const { ok, data } = await this.post<{ downloadUrl?: string; guideUrl?: string; emailed?: boolean; giveOne?: boolean }>(
      '/functions/v1/deliver-book',
      { reference },
    );
    if (!ok || !data.downloadUrl) throw new Error(data.error || 'We could not prepare your download yet.');
    return { downloadUrl: data.downloadUrl, guideUrl: data.guideUrl ?? '', emailed: Boolean(data.emailed), giveOne: Boolean(data.giveOne) };
  }

  async redeem(code: string, email: string) {
    const { ok, data } = await this.post<{ downloadUrl?: string; guideUrl?: string; emailed?: boolean }>('/functions/v1/redeem-code', { code, email });
    if (!ok || !data.downloadUrl) throw new Error(data.error || 'Something went wrong. Please try again in a moment.');
    return { downloadUrl: data.downloadUrl, guideUrl: data.guideUrl ?? '', emailed: Boolean(data.emailed) };
  }

  async sponsorEnquiry(input: {
    organisation: string;
    contactName: string;
    email: string;
    copies: number;
    message: string;
    website: string;
    startedAt: number;
  }) {
    const { ok, data } = await this.post<{ ok?: boolean }>('/functions/v1/sponsor-enquiry', input);
    if (!ok || !data.ok) throw new Error(data.error || 'Something went wrong. Please try again, or email hello@marvicspringville.com.');
  }

  /** Real ledger totals, or null until enough copies have been redeemed to show them. */
  async publicStats(): Promise<{ funded: number; redeemed: number } | null> {
    try {
      const { ok, data } = await this.post<Array<{ copies_funded: number | null; copies_redeemed: number | null }>>(
        '/rest/v1/rpc/give_one_public_stats',
        {},
      );
      const row = ok && Array.isArray(data) ? data[0] : null;
      if (!row || row.copies_funded == null || row.copies_redeemed == null) return null;
      return { funded: Number(row.copies_funded), redeemed: Number(row.copies_redeemed) };
    } catch {
      return null;
    }
  }
}
