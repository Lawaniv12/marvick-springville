import { Injectable, inject } from '@angular/core';
import { SupabaseClientService } from './supabase-client.service';

interface CheckoutResponse {
  authorization_url: string;
  reference: string;
}

@Injectable({ providedIn: 'root' })
export class BookPaymentService {
  private readonly supabase = inject(SupabaseClientService);

  async checkout(slug: string): Promise<void> {
    const client = this.supabase.requireClient();
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session) throw new Error('Sign in before purchasing a digital book.');
    const { data, error } = await client.functions.invoke<CheckoutResponse>('initialize-book-payment', {
      body: { slug, callback_url: `${window.location.origin}/orders/verify` },
    });
    if (error) throw error;
    if (!data?.authorization_url) throw new Error('The payment service did not return a checkout URL.');
    window.location.assign(data.authorization_url);
  }

  async verify(reference: string): Promise<string> {
    const { data, error } = await this.supabase.requireClient().functions.invoke<{ download_url: string }>(
      'verify-book-payment',
      { body: { reference } },
    );
    if (error) throw error;
    if (!data?.download_url) throw new Error('No secure download is available for this payment.');
    return data.download_url;
  }
}
