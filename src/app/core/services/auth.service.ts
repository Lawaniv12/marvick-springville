import { Injectable, inject, signal } from '@angular/core';
import { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { CmsRole } from '../models/cms.model';
import { SupabaseClientService } from './supabase-client.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SupabaseClientService);
  readonly user = signal<User | null>(null);
  readonly role = signal<CmsRole>('user');
  private initialized = false;

  async initialize(): Promise<void> {
    if (this.initialized || !this.supabase.client) return;
    this.initialized = true;
    const { data, error } = await this.supabase.client.auth.getSession();
    if (error) throw error;
    this.setSession(data.session);
    this.supabase.client.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => this.setSession(session));
  }

  async signIn(email: string, password: string): Promise<void> {
    const { data, error } = await this.supabase.requireClient().auth.signInWithPassword({ email, password });
    if (error) throw error;
    this.setSession(data.session);
  }

  async signOut(): Promise<void> {
    const { error } = await this.supabase.requireClient().auth.signOut();
    if (error) throw error;
    this.user.set(null);
    this.role.set('user');
  }

  private setSession(session: Session | null): void {
    const currentUser = session?.user ?? null;
    this.user.set(currentUser);
    const role = currentUser?.app_metadata['role'];
    this.role.set(role === 'admin' || role === 'editor' || role === 'reviewer' ? role : 'user');
  }
}
