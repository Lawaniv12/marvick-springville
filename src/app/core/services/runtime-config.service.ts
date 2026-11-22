import { Injectable, signal } from '@angular/core';

export interface RuntimeConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  googleAnalyticsId: string;
  clarityProjectId: string;
}

@Injectable({ providedIn: 'root' })
export class RuntimeConfigService {
  readonly value = signal<RuntimeConfig>({
    supabaseUrl: '',
    supabaseAnonKey: '',
    googleAnalyticsId: '',
    clarityProjectId: '',
  });

  async load(): Promise<void> {
    const url = new URL('runtime-config.json', document.baseURI);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Runtime configuration request failed (${response.status}).`);
    const config = await response.json() as Partial<RuntimeConfig>;
    this.value.set({
      supabaseUrl: config.supabaseUrl ?? '',
      supabaseAnonKey: config.supabaseAnonKey ?? '',
      googleAnalyticsId: config.googleAnalyticsId ?? '',
      clarityProjectId: config.clarityProjectId ?? '',
    });
  }
}
