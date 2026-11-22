import { Injectable, inject } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { RuntimeConfigService } from './runtime-config.service';

@Injectable({ providedIn: 'root' })
export class SupabaseClientService {
  private instance: SupabaseClient | null = null;
  private readonly runtimeConfig = inject(RuntimeConfigService);

  get client(): SupabaseClient | null {
    const { supabaseUrl, supabaseAnonKey } = this.runtimeConfig.value();
    if (!supabaseUrl || !supabaseAnonKey) return null;
    if (!this.instance) {
      this.instance = createClient(supabaseUrl, supabaseAnonKey, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
    }
    return this.instance;
  }

  get configured(): boolean {
    return this.client !== null;
  }

  requireClient(): SupabaseClient {
    if (!this.client) {
      throw new Error('Supabase is not configured. Set the public URL and anon key in the deployment environment.');
    }
    return this.client;
  }
}
