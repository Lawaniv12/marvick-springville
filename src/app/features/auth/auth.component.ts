import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { SupabaseClientService } from '../../core/services/supabase-client.service';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="account-page">
      <form class="account-card" (ngSubmit)="submit()">
        <p class="account-eyebrow">MarvicSpringville</p>
        <h1>Sign in</h1>
        <p>Access your account or authorized publishing tools.</p>
        @if (!configured()) {
          <p class="account-error" role="alert">Authentication is unavailable until Supabase is configured.</p>
        }
        <label for="account-email">Email address</label>
        <input id="account-email" name="email" type="email" [(ngModel)]="email" autocomplete="username" required>
        <label for="account-password">Password</label>
        <input id="account-password" name="password" type="password" [(ngModel)]="password" autocomplete="current-password" required>
        @if (error()) { <p class="account-error" role="alert">{{ error() }}</p> }
        <button type="submit" [disabled]="busy() || !configured()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
      </form>
    </section>
  `,
  styles: [`
    .account-page { min-height: 65vh; display: grid; place-items: center; padding: 3rem 1rem; background: #f7f8f3; }
    .account-card { display: grid; width: min(100%, 430px); gap: .8rem; padding: 2rem; border-radius: 18px; background: white; box-shadow: 0 12px 40px #1a33231a; }
    h1 { margin: 0; color: #263a30; font: 400 2.4rem/1.1 Georgia,serif; }
    .account-card > p { color: #64736a; line-height: 1.6; }
    .account-eyebrow { margin: 0; color: #416e59; font-size: .75rem; font-weight: 700; text-transform: uppercase; }
    label { margin-top: .5rem; color: #344a3d; font-size: .85rem; font-weight: 650; }
    input { min-height: 44px; padding: .6rem .75rem; border: 1px solid #ccd8cf; border-radius: 8px; font: inherit; }
    button { min-height: 46px; margin-top: .8rem; border: 0; border-radius: 999px; background: #365e4b; color: #fff; font-weight: 700; cursor: pointer; }
    button:disabled { opacity: .6; cursor: wait; }
    .account-error { color: #8a3028 !important; }
  `],
})
export class AuthComponent {
  private readonly auth = inject(AuthService);
  private readonly supabase = inject(SupabaseClientService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly configured = signal(this.supabase.configured);
  readonly busy = signal(false);
  readonly error = signal('');
  email = '';
  password = '';

  async submit(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.signIn(this.email.trim(), this.password);
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      await this.router.navigateByUrl(returnUrl?.startsWith('/') ? returnUrl : '/');
    } catch (error) {
      console.error('Authentication failed:', error);
      this.error.set('Sign-in failed. Check your credentials and try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
