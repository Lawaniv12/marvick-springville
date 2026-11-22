import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BookPaymentService } from '../../core/services/book-payment.service';

@Component({
  selector: 'app-order-verification',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="order-status">
      <section>
        <p class="eyebrow">Secure book delivery</p>
        <h1>{{ downloadUrl() ? 'Your book is ready' : 'Confirming your payment' }}</h1>
        @if (busy()) { <p role="status">Verifying the transaction with Paystack…</p> }
        @if (error()) { <p class="error" role="alert">{{ error() }}</p><a routerLink="/resources">Browse resources</a> }
        @if (downloadUrl()) {
          <p>Payment has been verified. This private download link expires shortly; use it to save your purchase.</p>
          <a class="download" [href]="downloadUrl()" rel="nofollow">Download your book</a>
        }
      </section>
    </main>
  `,
  styles: [`
    .order-status { min-height: 65vh; display: grid; place-items: center; padding: 2rem; background: #f7f8f3; }
    section { width: min(100%, 600px); padding: 2rem; border-radius: 16px; background: white; }
    h1 { color: #263a30; font: 400 clamp(2rem, 5vw, 3rem)/1.1 Georgia,serif; }
    p { color: #5e6f66; line-height: 1.7; }
    .eyebrow { color: #416e59; font-size: .75rem; font-weight: 700; text-transform: uppercase; }
    .error { color: #8a3028; }
    .download { display: inline-flex; margin-top: 1rem; padding: .8rem 1rem; border-radius: 999px; background: #365e4b; color: white; text-decoration: none; font-weight: 700; }
  `],
})
export class OrderVerificationComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly payments = inject(BookPaymentService);
  readonly downloadUrl = signal('');
  readonly error = signal('');
  readonly busy = signal(true);

  async ngOnInit(): Promise<void> {
    const reference = this.route.snapshot.queryParamMap.get('reference');
    if (!reference || !/^[A-Za-z0-9_-]{8,120}$/.test(reference)) {
      this.error.set('A valid payment reference was not provided.');
      this.busy.set(false);
      return;
    }
    try {
      this.downloadUrl.set(await this.payments.verify(reference));
    } catch (error) {
      console.error('Book payment verification failed:', error);
      this.error.set(error instanceof Error ? error.message : 'Payment verification failed. Contact support if you were charged.');
    } finally {
      this.busy.set(false);
    }
  }
}
