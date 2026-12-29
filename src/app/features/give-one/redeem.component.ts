import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BookApiService } from '../../core/services/book-api.service';

const CODE_REJECTED = "This code can't be used. Please ask the person who gave it to you for a new one.";

/**
 * /redeem: a code from a clinic or support group, and an email address. Nothing else is asked.
 * Nothing is kept in the browser, and the code and email only ever travel in a POST body.
 */
@Component({
  selector: 'app-redeem',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './redeem.component.html',
  styleUrl: './give-one-page.scss',
})
export class RedeemComponent {
  private readonly api = inject(BookApiService);

  code = '';
  email = '';
  readonly submitting = signal(false);
  readonly error = signal('');
  readonly result = signal<{ downloadUrl: string; guideUrl: string; emailed: boolean } | null>(null);

  async submit(): Promise<void> {
    if (this.submitting()) return;
    const code = this.code.trim();
    const email = this.email.trim();
    if (code.replace(/[^A-Za-z0-9]/g, '').length !== 8) {
      this.error.set(CODE_REJECTED);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.error.set('Please enter a valid email address.');
      return;
    }
    this.error.set('');
    this.submitting.set(true);
    try {
      const result = await this.api.redeem(code, email);
      this.result.set(result);
      if (result.emailed) this.code = ''; // keep it only while a retry may be needed
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Something went wrong. Please try again in a moment.');
    } finally {
      this.submitting.set(false);
    }
  }

  tryAgain(): void {
    this.result.set(null);
  }
}
