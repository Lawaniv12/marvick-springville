import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BOOK_PRICE_KOBO, formatNaira } from '../../core/config/book-pricing';
import { BookApiService } from '../../core/services/book-api.service';

/** /sponsor: organisations ask to sponsor copies. Enquiry only; no online payment. */
@Component({
  selector: 'app-sponsor',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './sponsor.component.html',
  styleUrl: './give-one-page.scss',
})
export class SponsorComponent {
  private readonly api = inject(BookApiService);
  private readonly startedAt = Date.now();

  readonly pricePerCopy = formatNaira(BOOK_PRICE_KOBO);
  organisation = '';
  contactName = '';
  email = '';
  copies: number | null = 20;
  message = '';
  /** Honeypot: hidden from people; bots fill it in. */
  website = '';

  readonly submitting = signal(false);
  readonly error = signal('');
  readonly sent = signal(false);

  get total(): string {
    const n = Number(this.copies);
    return Number.isInteger(n) && n > 0 ? formatNaira(n * BOOK_PRICE_KOBO) : '';
  }

  async submit(): Promise<void> {
    if (this.submitting()) return;
    const copies = Number(this.copies);
    if (this.organisation.trim().length < 2) return this.error.set('Please enter your organisation’s name.');
    if (this.contactName.trim().length < 2) return this.error.set('Please enter a contact name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim())) return this.error.set('Please enter a valid email address.');
    if (!Number.isInteger(copies) || copies < 1 || copies > 100000) return this.error.set('Please enter how many copies, from 1 to 100,000.');

    this.error.set('');
    this.submitting.set(true);
    try {
      await this.api.sponsorEnquiry({
        organisation: this.organisation.trim(),
        contactName: this.contactName.trim(),
        email: this.email.trim(),
        copies,
        message: this.message.trim(),
        website: this.website,
        startedAt: this.startedAt,
      });
      this.sent.set(true);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      this.submitting.set(false);
    }
  }
}
