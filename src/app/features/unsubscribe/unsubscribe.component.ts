import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NewsletterService } from '../../core/services/newsletter.service';

@Component({
  selector: 'app-unsubscribe',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="unsub-page" aria-labelledby="unsub-title">
      <div class="unsub-card">
        <p class="unsub-eyebrow">MarvicSpringville · Email preferences</p>
        @if (state() === 'loading') {
          <h1 id="unsub-title">Updating your preferences…</h1>
          <p>Please wait a moment while we remove your address from future newsletters.</p>
        } @else if (state() === 'done') {
          <h1 id="unsub-title">You have been unsubscribed.</h1>
          <p>You will no longer receive weekly or monthly newsletters from MarvicSpringville. You can always re-join on the homepage if you change your mind.</p>
        } @else {
          <h1 id="unsub-title">Unsubscribe link not recognized.</h1>
          <p>{{ errorMessage() }}</p>
        }
        <div class="unsub-actions">
          <a routerLink="/" class="unsub-btn">Return to MarvicSpringville</a>
          <a routerLink="/guidance" class="unsub-link">Browse health guidance</a>
        </div>
      </div>
    </section>
  `,
  styles: [`
    :host { display: block; }
    .unsub-page {
      min-height: 70vh;
      display: grid;
      place-items: center;
      padding: 8.5rem 1.5rem 5rem;
      background: #f7f5ef;
      color: #241f1b;
    }
    .unsub-card {
      width: min(540px, 100%);
      padding: clamp(1.75rem, 5vw, 3rem);
      border: 1px solid rgba(36, 31, 27, 0.12);
      border-radius: 14px;
      background: #fffef9;
      box-shadow: 0 22px 55px rgba(49, 6, 7, 0.08);
    }
    .unsub-eyebrow {
      margin: 0 0 0.85rem;
      color: #8b6f47;
      font-size: 0.7rem;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
    }
    h1 {
      margin: 0 0 1rem;
      font-family: var(--font-display, Georgia, serif);
      font-size: clamp(2rem, 4vw, 2.75rem);
      font-weight: 400;
      line-height: 1.08;
    }
    p {
      margin: 0;
      color: #5e594f;
      line-height: 1.72;
    }
    .unsub-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 1.25rem;
      margin-top: 1.75rem;
    }
    .unsub-btn {
      display: inline-flex;
      min-height: 46px;
      align-items: center;
      justify-content: center;
      padding: 0.7rem 1.25rem;
      border-radius: 6px;
      background: #310607;
      color: #ffffff;
      font-size: 0.85rem;
      font-weight: 700;
      text-decoration: none;
    }
    .unsub-btn:hover { background: #4a0809; }
    .unsub-link {
      color: #4a0809;
      font-size: 0.86rem;
      font-weight: 700;
      text-decoration: none;
    }
  `],
})
export class UnsubscribeComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly newsletter = inject(NewsletterService);

  readonly state = signal<'loading' | 'done' | 'error'>('loading');
  readonly errorMessage = signal('This unsubscribe link may be incomplete or expired.');

  async ngOnInit(): Promise<void> {
    const token = this.route.snapshot.queryParamMap.get('token') ?? '';
    if (!token) {
      this.state.set('error');
      this.errorMessage.set('No unsubscribe token was included in this link. Please use the Unsubscribe link from the bottom of your email.');
      return;
    }

    try {
      const ok = await this.newsletter.unsubscribeByToken(token);
      if (ok) {
        this.state.set('done');
      } else {
        this.state.set('error');
        this.errorMessage.set('This subscription was already removed or the link is no longer valid.');
      }
    } catch (err) {
      this.state.set('error');
      this.errorMessage.set(err instanceof Error ? err.message : 'Unable to process unsubscribe request.');
    }
  }
}
