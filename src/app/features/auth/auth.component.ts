import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NewsletterService } from '../../core/services/newsletter.service';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="auth-page" aria-labelledby="auth-title">
      <div class="auth-card">
        <p class="auth-eyebrow">MarvicSpringville · Admin access</p>

        @if (newsletter.isAuthenticated()) {
          <h1 id="auth-title">You’re signed in.</h1>
          <p class="auth-lead">Signed in as <strong>{{ newsletter.userEmail() }}</strong>.</p>
          <div class="auth-actions">
            <a routerLink="/studio" class="auth-btn">Open Newsletter Studio <span aria-hidden="true">→</span></a>
            <button type="button" class="auth-btn-outline" (click)="signOut()">Sign out</button>
          </div>
        } @else {
          <h1 id="auth-title">Sign in to Newsletter Studio</h1>
          <p class="auth-lead">View reader signups, draft newsletters, and send updates as MarvicSpringville.</p>

          <form class="auth-form" (ngSubmit)="submit()">
            <label>
              Admin email
              <input
                name="email"
                type="email"
                [(ngModel)]="email"
                autocomplete="email"
                placeholder="you@marvicspringville.com"
                required
              >
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                [(ngModel)]="password"
                autocomplete="current-password"
                placeholder="Enter your password"
                required
              >
            </label>

            @if (error()) {
              <p class="auth-error" role="alert">{{ error() }}</p>
            }

            <button class="auth-btn" type="submit" [disabled]="submitting()">
              {{ submitting() ? 'Signing in…' : 'Sign in to Studio' }}
              @if (!submitting()) { <span aria-hidden="true">→</span> }
            </button>
          </form>

          <p class="auth-note">
            Accounts are managed in your Supabase project under <strong>Authentication → Users</strong> and granted access via <code>newsletter_admins</code>.
          </p>
        }
      </div>
    </section>
  `,
  styles: [`
    :host { display: block; }
    .auth-page {
      min-height: 76vh;
      display: grid;
      place-items: center;
      padding: 8.5rem 1.25rem 5rem;
      background: #f7f5ef;
      color: #241f1b;
    }
    .auth-card {
      width: min(460px, 100%);
      padding: clamp(1.75rem, 5vw, 2.75rem);
      border: 1px solid rgba(36, 31, 27, 0.12);
      border-radius: 14px;
      background: #fffef9;
      box-shadow: 0 24px 60px rgba(49, 6, 7, 0.08);
    }
    .auth-eyebrow {
      margin: 0 0 0.75rem;
      color: #8b6f47;
      font-size: 0.7rem;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
    }
    h1 {
      margin: 0 0 0.75rem;
      font-family: var(--font-display, Georgia, serif);
      font-size: clamp(1.95rem, 4vw, 2.55rem);
      font-weight: 400;
      line-height: 1.08;
    }
    .auth-lead {
      margin: 0 0 1.65rem;
      color: #5e594f;
      font-size: 0.94rem;
      line-height: 1.65;
    }
    .auth-form {
      display: grid;
      gap: 1rem;
    }
    .auth-form label {
      display: grid;
      gap: 0.4rem;
      color: #534c44;
      font-size: 0.72rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .auth-form input {
      width: 100%;
      height: 48px;
      padding: 0 0.85rem;
      border: 1px solid rgba(36, 31, 27, 0.2);
      border-radius: 6px;
      background: #ffffff;
      color: #241f1b;
      font-size: 0.95rem;
      outline: 0;
    }
    .auth-form input:focus {
      border-color: #4a0809;
      box-shadow: 0 0 0 3px rgba(74, 8, 9, 0.12);
    }
    .auth-error {
      margin: 0;
      color: #a6261e;
      font-size: 0.84rem;
      line-height: 1.5;
    }
    .auth-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
    }
    .auth-btn {
      display: inline-flex;
      min-height: 48px;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      padding: 0.75rem 1.3rem;
      border: 0;
      border-radius: 6px;
      background: #310607;
      color: #ffffff;
      font-size: 0.88rem;
      font-weight: 700;
      text-decoration: none;
      cursor: pointer;
    }
    .auth-btn:hover:not(:disabled) { background: #4a0809; }
    .auth-btn:disabled { opacity: 0.65; cursor: wait; }
    .auth-btn-outline {
      display: inline-flex;
      min-height: 48px;
      align-items: center;
      justify-content: center;
      padding: 0.75rem 1.2rem;
      border: 1px solid rgba(36, 31, 27, 0.2);
      border-radius: 6px;
      background: #ffffff;
      color: #241f1b;
      font-size: 0.86rem;
      font-weight: 700;
      cursor: pointer;
    }
    .auth-note {
      margin: 1.4rem 0 0;
      color: #776f65;
      font-size: 0.78rem;
      line-height: 1.6;
    }
    code {
      padding: 0.12rem 0.35rem;
      border-radius: 4px;
      background: #efeae0;
      color: #241f1b;
    }
  `],
})
export class AuthComponent implements OnInit {
  readonly newsletter = inject(NewsletterService);
  private readonly router = inject(Router);

  email = '';
  password = '';
  readonly submitting = signal(false);
  readonly error = signal('');

  ngOnInit(): void {
    if (this.newsletter.isAuthenticated()) {
      void this.router.navigateByUrl('/studio');
    }
  }

  async submit(): Promise<void> {
    if (this.submitting()) return;
    const email = this.email.trim();
    if (!email || !this.password) {
      this.error.set('Please enter both your email address and password.');
      return;
    }

    this.error.set('');
    this.submitting.set(true);
    try {
      await this.newsletter.signIn(email, this.password);
      await this.router.navigateByUrl('/studio');
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      this.submitting.set(false);
    }
  }

  async signOut(): Promise<void> {
    await this.newsletter.signOut();
  }
}
