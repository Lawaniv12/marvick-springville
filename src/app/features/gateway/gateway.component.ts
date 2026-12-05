import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PaystackService } from '../../core/services/paystack.service';
import { RevealOnScrollDirective } from '../../shared/directives/reveal-on-scroll.directive';

const BOOK_PRICE_KOBO = 1250000;

@Component({
  selector: 'app-gateway',
  standalone: true,
  imports: [FormsModule, RevealOnScrollDirective],
  templateUrl: './gateway.component.html',
  styleUrl: './gateway.component.scss',
})
export class GatewayComponent implements OnInit, OnDestroy {
  private readonly paystack = inject(PaystackService);
  readonly subscribed = signal(false);
  readonly checkoutOpen = signal(false);
  readonly checkoutError = signal('');
  readonly paymentComplete = signal(false);
  readonly waitlistJoined = signal(false);
  readonly selectedChapter = signal(0);
  readonly openFaq = signal<number | null>(0);
  readonly countdown = signal({ days: '00', hours: '00', minutes: '00', seconds: '00' });
  readonly bookPrice = '₦12,500';
  email = '';
  waitlistEmail = '';
  buyerName = '';
  buyerEmail = '';
  buyerPhone = '';
  private timer?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    this.updateCountdown();
    this.timer = setInterval(() => this.updateCountdown(), 1000);
  }

  selectChapter(index: number): void {
    this.selectedChapter.set(index);
  }

  toggleFaq(index: number): void {
    this.openFaq.update(current => current === index ? null : index);
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private updateCountdown(): void {
    const duration = 14 * 24 * 60 * 60 * 1000;
    const stored = localStorage.getItem('ms_launch_countdown');
    const end = stored ? Number(stored) : Date.now() + duration;
    if (!stored) localStorage.setItem('ms_launch_countdown', String(end));

    const remaining = Math.max(0, end - Date.now());
    const days = Math.floor(remaining / 86400000);
    const hours = Math.floor((remaining % 86400000) / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    this.countdown.set({
      days: String(days).padStart(2, '0'),
      hours: String(hours).padStart(2, '0'),
      minutes: String(minutes).padStart(2, '0'),
      seconds: String(seconds).padStart(2, '0'),
    });
  }

  joinWaitlist(): void {
    const normalizedEmail = this.waitlistEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return;

    try {
      const existing = JSON.parse(localStorage.getItem('ms_founding_readers') ?? '[]') as string[];
      localStorage.setItem('ms_founding_readers', JSON.stringify(Array.from(new Set([...existing, normalizedEmail]))));
    } catch {
      localStorage.setItem('ms_founding_readers', JSON.stringify([normalizedEmail]));
    }
    this.waitlistJoined.set(true);
  }

  subscribe(): void {
    const normalizedEmail = this.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return;

    try {
      const existing = JSON.parse(localStorage.getItem('ms_book_subscribers') ?? '[]') as string[];
      const subscribers = Array.from(new Set([...existing, normalizedEmail]));
      localStorage.setItem('ms_book_subscribers', JSON.stringify(subscribers));
    } catch {
      localStorage.setItem('ms_book_subscribers', JSON.stringify([normalizedEmail]));
    }

    this.subscribed.set(true);
  }

  openCheckout(): void {
    this.checkoutError.set('');
    this.paymentComplete.set(false);
    this.checkoutOpen.set(true);
  }

  closeCheckout(): void {
    if (!this.paymentComplete()) this.checkoutOpen.set(false);
  }

  payForBook(): void {
    const name = this.buyerName.trim();
    const email = this.buyerEmail.trim();
    const phone = this.buyerPhone.trim();

    if (!name || !email || !phone) {
      this.checkoutError.set('Please enter your name, email address, and phone number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.checkoutError.set('Please enter a valid email address.');
      return;
    }

    this.checkoutError.set('');
    const ref = this.paystack.generateRef('BOOK-BTD');
    this.paystack.pay({
      email,
      amount: BOOK_PRICE_KOBO,
      name,
      phone,
      ref,
      metadata: {
        'Book': 'Beyond The Diagnosis',
        'Author': 'Dr. Maryann Lawani',
        'Payment Type': 'Book Purchase',
      },
      onSuccess: (response) => {
        try {
          localStorage.setItem('ms_last_book_purchase', JSON.stringify({
            reference: response.reference,
            name,
            email,
            phone,
            amount: BOOK_PRICE_KOBO,
            paidAt: new Date().toISOString(),
          }));
        } catch {}
        this.paymentComplete.set(true);
        this.checkoutOpen.set(true);
      },
      onCancel: () => {
        this.checkoutError.set('Payment was cancelled. You can try again whenever you’re ready.');
      },
    });
  }
}
