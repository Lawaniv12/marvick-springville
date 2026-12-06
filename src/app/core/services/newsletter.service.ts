import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, firstValueFrom, of, throwError } from 'rxjs';
import { SUPABASE_CONFIG } from '../config/supabase.config';

export type SubscriberStatus = 'active' | 'unsubscribed';
export type CampaignStatus = 'draft' | 'sent' | 'failed';

export interface NewsletterSubscriber {
  id: string;
  email: string;
  status: SubscriberStatus;
  source: string;
  consent_at: string;
  unsubscribe_token: string;
  unsubscribed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NewsletterCampaign {
  id: string;
  subject: string;
  preview_text: string;
  body: string;
  status: CampaignStatus;
  recipient_count: number;
  error_message: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupabaseSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: {
    id: string;
    email?: string;
  };
}

export interface SendNewsletterResult {
  ok: boolean;
  mode: 'test' | 'campaign';
  recipientCount: number;
  to?: string;
}

const SESSION_STORAGE_KEY = 'ms_newsletter_session';

@Injectable({ providedIn: 'root' })
export class NewsletterService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = SUPABASE_CONFIG.url;
  private readonly anonKey = SUPABASE_CONFIG.anonKey;

  private readonly sessionState = signal<SupabaseSession | null>(this.loadStoredSession());

  readonly session = this.sessionState.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this.sessionState()?.access_token));
  readonly userEmail = computed(() => this.sessionState()?.user?.email ?? '');

  private anonHeaders(): HttpHeaders {
    return new HttpHeaders({
      apikey: this.anonKey,
      Authorization: `Bearer ${this.anonKey}`,
      'Content-Type': 'application/json',
    });
  }

  private authHeaders(token: string, extra?: Record<string, string>): HttpHeaders {
    return new HttpHeaders({
      apikey: this.anonKey,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...extra,
    });
  }

  private loadStoredSession(): SupabaseSession | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SupabaseSession;
      if (!parsed?.access_token || !parsed?.user?.id) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  private persistSession(session: SupabaseSession | null): void {
    this.sessionState.set(session);
    if (typeof localStorage === 'undefined') return;
    try {
      if (session) {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {}
  }

  private extractErrorMessage(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const body = err.error;
      if (typeof body === 'string' && body.trim()) return body;
      if (body && typeof body === 'object') {
        const msg = (body as { error_description?: string; message?: string; error?: string; msg?: string });
        return msg.error_description || msg.message || msg.error || msg.msg || fallback;
      }
    }
    if (err instanceof Error && err.message) return err.message;
    return fallback;
  }

  private async ensureAccessToken(): Promise<string> {
    const current = this.sessionState();
    if (!current) {
      throw new Error('Please sign in first.');
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (current.expires_at && current.expires_at - 60 > nowSec) {
      return current.access_token;
    }

    if (!current.refresh_token) {
      this.persistSession(null);
      throw new Error('Your session expired. Please sign in again.');
    }

    try {
      const refreshed = await firstValueFrom(
        this.http.post<{
          access_token: string;
          refresh_token: string;
          expires_in: number;
          user: { id: string; email?: string };
        }>(
          `${this.baseUrl}/auth/v1/token?grant_type=refresh_token`,
          { refresh_token: current.refresh_token },
          { headers: this.anonHeaders() },
        ),
      );

      const nextSession: SupabaseSession = {
        access_token: refreshed.access_token,
        refresh_token: refreshed.refresh_token,
        expires_at: Math.floor(Date.now() / 1000) + (refreshed.expires_in || 3600),
        user: refreshed.user,
      };
      this.persistSession(nextSession);
      return nextSession.access_token;
    } catch {
      this.persistSession(null);
      throw new Error('Your session expired. Please sign in again.');
    }
  }

  async signIn(email: string, password: string): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.post<{
          access_token: string;
          refresh_token: string;
          expires_in: number;
          user: { id: string; email?: string };
        }>(
          `${this.baseUrl}/auth/v1/token?grant_type=password`,
          { email: email.trim().toLowerCase(), password },
          { headers: this.anonHeaders() },
        ),
      );

      this.persistSession({
        access_token: res.access_token,
        refresh_token: res.refresh_token,
        expires_at: Math.floor(Date.now() / 1000) + (res.expires_in || 3600),
        user: res.user,
      });
    } catch (err) {
      throw new Error(this.extractErrorMessage(err, 'Invalid email or password.'));
    }
  }

  async signOut(): Promise<void> {
    const token = this.sessionState()?.access_token;
    this.persistSession(null);
    if (!token) return;
    await firstValueFrom(
      this.http
        .post(`${this.baseUrl}/auth/v1/logout`, {}, { headers: this.authHeaders(token) })
        .pipe(catchError(() => of(null))),
    );
  }

  async subscribeWaitlist(email: string, source = 'waitlist'): Promise<void> {
    const normalized = email.trim().toLowerCase();
    try {
      await firstValueFrom(
        this.http.post<{ subscribed: boolean }>(
          `${this.baseUrl}/rest/v1/rpc/subscribe_waitlist`,
          { p_email: normalized, p_source: source },
          { headers: this.anonHeaders() },
        ),
      );
    } catch (err) {
      throw new Error(this.extractErrorMessage(err, 'Could not save your email right now. Please try again.'));
    }
  }

  async unsubscribeByToken(token: string): Promise<boolean> {
    const cleaned = token.trim();
    if (!cleaned) return false;
    try {
      const res = await firstValueFrom(
        this.http.post<{ unsubscribed: boolean }>(
          `${this.baseUrl}/rest/v1/rpc/unsubscribe_by_token`,
          { p_token: cleaned },
          { headers: this.anonHeaders() },
        ),
      );
      return Boolean(res?.unsubscribed);
    } catch (err) {
      throw new Error(this.extractErrorMessage(err, 'Unable to process your unsubscribe request.'));
    }
  }

  async listSubscribers(): Promise<NewsletterSubscriber[]> {
    const token = await this.ensureAccessToken();
    try {
      return await firstValueFrom(
        this.http.get<NewsletterSubscriber[]>(
          `${this.baseUrl}/rest/v1/newsletter_subscribers?select=*&order=created_at.desc`,
          { headers: this.authHeaders(token) },
        ),
      );
    } catch (err) {
      throw new Error(this.extractErrorMessage(err, 'Unable to load subscribers. Ensure your account is listed in newsletter_admins.'));
    }
  }

  async addSubscriber(email: string, source = 'manual'): Promise<NewsletterSubscriber> {
    const token = await this.ensureAccessToken();
    const normalized = email.trim().toLowerCase();
    try {
      const rows = await firstValueFrom(
        this.http.post<NewsletterSubscriber[]>(
          `${this.baseUrl}/rest/v1/newsletter_subscribers?on_conflict=email`,
          {
            email: normalized,
            status: 'active',
            source,
            consent_at: new Date().toISOString(),
            unsubscribed_at: null,
          },
          {
            headers: this.authHeaders(token, {
              Prefer: 'resolution=merge-duplicates,return=representation',
            }),
          },
        ),
      );
      return rows[0];
    } catch (err) {
      throw new Error(this.extractErrorMessage(err, 'Unable to add subscriber.'));
    }
  }

  async updateSubscriberStatus(id: string, status: SubscriberStatus): Promise<NewsletterSubscriber> {
    const token = await this.ensureAccessToken();
    try {
      const rows = await firstValueFrom(
        this.http.patch<NewsletterSubscriber[]>(
          `${this.baseUrl}/rest/v1/newsletter_subscribers?id=eq.${encodeURIComponent(id)}`,
          {
            status,
            unsubscribed_at: status === 'unsubscribed' ? new Date().toISOString() : null,
          },
          {
            headers: this.authHeaders(token, { Prefer: 'return=representation' }),
          },
        ),
      );
      return rows[0];
    } catch (err) {
      throw new Error(this.extractErrorMessage(err, 'Unable to update subscriber status.'));
    }
  }

  async deleteSubscriber(id: string): Promise<void> {
    const token = await this.ensureAccessToken();
    try {
      await firstValueFrom(
        this.http.delete(
          `${this.baseUrl}/rest/v1/newsletter_subscribers?id=eq.${encodeURIComponent(id)}`,
          { headers: this.authHeaders(token) },
        ),
      );
    } catch (err) {
      throw new Error(this.extractErrorMessage(err, 'Unable to remove subscriber.'));
    }
  }

  async listCampaigns(): Promise<NewsletterCampaign[]> {
    const token = await this.ensureAccessToken();
    try {
      return await firstValueFrom(
        this.http.get<NewsletterCampaign[]>(
          `${this.baseUrl}/rest/v1/newsletter_campaigns?select=*&order=updated_at.desc`,
          { headers: this.authHeaders(token) },
        ),
      );
    } catch (err) {
      throw new Error(this.extractErrorMessage(err, 'Unable to load campaigns.'));
    }
  }

  async saveCampaignDraft(input: {
    id?: string | null;
    subject: string;
    preview_text: string;
    body: string;
  }): Promise<NewsletterCampaign> {
    const token = await this.ensureAccessToken();
    const payload = {
      subject: input.subject.trim(),
      preview_text: input.preview_text.trim(),
      body: input.body.trim(),
      status: 'draft' as const,
    };

    try {
      if (input.id) {
        const rows = await firstValueFrom(
          this.http.patch<NewsletterCampaign[]>(
            `${this.baseUrl}/rest/v1/newsletter_campaigns?id=eq.${encodeURIComponent(input.id)}`,
            payload,
            { headers: this.authHeaders(token, { Prefer: 'return=representation' }) },
          ),
        );
        return rows[0];
      }

      const rows = await firstValueFrom(
        this.http.post<NewsletterCampaign[]>(
          `${this.baseUrl}/rest/v1/newsletter_campaigns`,
          payload,
          { headers: this.authHeaders(token, { Prefer: 'return=representation' }) },
        ),
      );
      return rows[0];
    } catch (err) {
      throw new Error(this.extractErrorMessage(err, 'Unable to save draft.'));
    }
  }

  async deleteCampaign(id: string): Promise<void> {
    const token = await this.ensureAccessToken();
    try {
      await firstValueFrom(
        this.http.delete(
          `${this.baseUrl}/rest/v1/newsletter_campaigns?id=eq.${encodeURIComponent(id)}`,
          { headers: this.authHeaders(token) },
        ),
      );
    } catch (err) {
      throw new Error(this.extractErrorMessage(err, 'Unable to delete campaign.'));
    }
  }

  /** Uploads an image to the public newsletter-images bucket and returns its public URL. */
  async uploadNewsletterImage(file: File): Promise<string> {
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowed.includes(file.type)) {
      throw new Error('Please choose a JPG, PNG, GIF or WebP image.');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('That image is larger than 5 MB. Please use a smaller one.');
    }

    const token = await this.ensureAccessToken();
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext}`;

    const res = await fetch(`${this.baseUrl}/storage/v1/object/newsletter-images/${path}`, {
      method: 'POST',
      headers: {
        apikey: this.anonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': file.type,
        'Cache-Control': '31536000',
      },
      body: file,
    });
    if (!res.ok) {
      const detail = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      const message = detail.message || detail.error || `Upload failed (${res.status}).`;
      throw new Error(
        /bucket not found/i.test(message)
          ? 'Image storage is not set up yet. Run the newsletter_images migration in Supabase.'
          : message,
      );
    }
    return `${this.baseUrl}/storage/v1/object/public/newsletter-images/${path}`;
  }

  async sendNewsletter(params: {
    mode: 'test' | 'campaign';
    campaignId?: string | null;
    subject: string;
    previewText: string;
    body: string;
    testEmail?: string;
  }): Promise<SendNewsletterResult> {
    const token = await this.ensureAccessToken();
    try {
      return await firstValueFrom(
        this.http.post<SendNewsletterResult>(
          `${this.baseUrl}/functions/v1/send-newsletter`,
          {
            mode: params.mode,
            campaignId: params.campaignId || undefined,
            subject: params.subject,
            previewText: params.previewText,
            body: params.body,
            testEmail: params.testEmail,
          },
          { headers: this.authHeaders(token) },
        ).pipe(
          catchError(err => throwError(() => err)),
        ),
      );
    } catch (err) {
      throw new Error(this.extractErrorMessage(err, 'Sending failed. Verify send-newsletter is deployed and RESEND_API_KEY is set.'));
    }
  }
}
