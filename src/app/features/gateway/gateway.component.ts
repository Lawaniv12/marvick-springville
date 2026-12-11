import { afterNextRender, Component, computed, DestroyRef, HostListener, inject, isDevMode, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NewsletterService } from '../../core/services/newsletter.service';
import { PaystackService } from '../../core/services/paystack.service';
import { SUPABASE_CONFIG } from '../../core/config/supabase.config';
import { BOOK_OFFER, bookPriceKoboAt, formatNaira, isOfferActiveAt } from '../../core/config/book-pricing';
import {
  AUTHOR_CREDENTIALS,
  BOOK_QUOTES,
  canShow,
  clinicCoverage,
  isPlaceholder,
  PAYMENT_DESCRIPTOR,
} from '../../core/config/book-content';
import { RevealOnScrollDirective } from '../../shared/directives/reveal-on-scroll.directive';

const AFFILIATE_STORAGE_KEY = 'ms_affiliate';
const AFFILIATE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // a referral counts for 30 days
const AFFILIATE_CODE_PATTERN = /^[a-z0-9-]{2,40}$/;

interface Affiliate {
  code: string;
  name: string;
  subaccount_code: string;
  commission_percent: number;
}

interface ChapterPreview {
  number: string;
  label: string;
  title: string;
  summary: string;
  quote?: string;
  excerpt: string;
  page: string;
}

interface BookFaq {
  question: string;
  answer: string;
}

@Component({
  selector: 'app-gateway',
  standalone: true,
  imports: [FormsModule, RevealOnScrollDirective],
  templateUrl: './gateway.component.html',
  styleUrl: './gateway.component.scss',
})
export class GatewayComponent {
  private readonly paystack = inject(PaystackService);
  private readonly newsletter = inject(NewsletterService);

  readonly checkoutOpen = signal(false);
  readonly checkoutError = signal('');
  readonly paymentComplete = signal(false);
  readonly paymentReference = signal('');
  readonly delivering = signal(false);
  readonly downloadUrl = signal('');
  readonly guideUrl = signal('');
  readonly deliveryEmailed = signal(false);
  readonly deliveryError = signal('');
  readonly waitlistJoined = signal(false);
  readonly waitlistSubmitting = signal(false);
  readonly waitlistError = signal('');
  readonly selectedChapter = signal(0);
  readonly openFaq = signal<number | null>(0);
  /** The floating offer starts as a small pill and only opens into the full card when the reader asks. */
  readonly offerExpanded = signal(false);
  /** The floating offer appears once the hero's offer card has scrolled out of view. */
  readonly pastHero = signal(false);
  /** Hidden near the end of the page (email capture, final CTA, footer), which have their own calls to action. */
  readonly nearPageEnd = signal(false);
  readonly showFloatingOffer = computed(() => this.pastHero() && !this.nearPageEnd() && !this.checkoutOpen());
  /** Turn on once the "Why I wrote this book" video is uploaded (and update the embed URL in the template). */
  readonly showAuthorVideo = true;

  /** Refreshed every few seconds for the countdown (shown to the minute) and the automatic price change at BOOK_OFFER.endsAt. */
  readonly now = signal(Date.now());
  readonly isPrelaunch = computed(() => isOfferActiveAt(this.now()));
  readonly priceKobo = computed(() => bookPriceKoboAt(this.now()));
  readonly regularPrice = formatNaira(BOOK_OFFER.regularPriceKobo);
  readonly offerEndsLabel = BOOK_OFFER.endsLabel;
  readonly countdown = computed(() => {
    const ms = Math.max(0, BOOK_OFFER.endsAt - this.now());
    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      days: pad(Math.floor(ms / 86_400_000)),
      hours: pad(Math.floor(ms / 3_600_000) % 24),
      minutes: pad(Math.floor(ms / 60_000) % 60),
    };
  });

  // Trust content (see core/config/book-content.ts). Blocks with placeholders render in development only.
  readonly bookQuotes = BOOK_QUOTES;
  readonly credentials = AUTHOR_CREDENTIALS;
  readonly showCredentials = canShow(...AUTHOR_CREDENTIALS.map(c => c.value));
  readonly clinicCoverage = clinicCoverage();
  readonly affiliate = signal<Affiliate | null>(null);

  get bookPrice(): string {
    return formatNaira(this.priceKobo());
  }

  get savings(): string {
    return formatNaira(BOOK_OFFER.regularPriceKobo - this.priceKobo());
  }

  get buyerFirstName(): string {
    return this.buyerName.trim().split(/s+/)[0] ?? '';
  }

  waitlistEmail = '';
  waitlistConsent = false;
  buyerName = '';
  buyerEmail = '';
  buyerPhone = '';

  readonly chapters: ChapterPreview[] = [
    {
      number: 'Chapter One',
      label: 'Beyond the Stigma',
      title: 'Beyond the Stigma',
      summary: 'The truth about HIV, told through a story from the clinic.',
      quote: '“The most painful part of a diagnosis is not always the virus itself, but the fear of how the world will respond.”',
      excerpt: 'It begins in a clinic room, with one patient and one diagnosis. You will see what HIV really is, why stigma hurts more than the virus, and the person who lives beyond the label.',
      page: '10',
    },
    {
      number: 'Chapter Two',
      label: 'How HIV Spreads',
      title: 'How HIV Spreads',
      summary: 'How HIV is passed on, how it is not, and the myths that must end.',
      excerpt: 'Hugs, handshakes, shared plates, mosquitoes: what is safe and what is not. Clear medical facts that replace fear and rumours with understanding.',
      page: '21',
    },
    {
      number: 'Chapter Three',
      label: 'Prevention and Protection',
      title: 'Prevention and Protection',
      summary: 'PrEP, PEP, condoms, testing, and everyday protective choices.',
      excerpt: 'PrEP, PEP, condoms and regular testing, explained simply. Includes what to do in the first 72 hours after a possible exposure.',
      page: '29',
    },
    {
      number: 'Chapter Four',
      label: 'Living with HIV',
      title: 'Living with HIV',
      summary: 'From diagnosis to thriving with treatment, relationships, and purpose.',
      excerpt: 'Starting treatment, staying undetectable, telling the people you love, marriage, children and work. A realistic picture of a full life with HIV.',
      page: '41',
    },
    {
      number: 'Chapter Five',
      // TODO: Confirm the new Chapter 5 title and description with Dr. Maryann (previously "A Call to Action").
      label: 'Life Beyond Stigma',
      title: 'Life Beyond Stigma',
      summary: 'Building relationships and communities where dignity comes first.',
      excerpt: 'What families, churches, schools and workplaces can do to replace stigma with care, and how one informed person can change a whole community.',
      page: '56',
    },
  ];

  readonly faqs: BookFaq[] = [
    {
      question: 'How do I get the book after paying?',
      answer: 'By email, within minutes. As soon as your payment is confirmed we email the book to you as a PDF attachment, together with your free Clinic Referral Directory, so it is safe in your inbox even if your phone or connection goes off during checkout. A download button also appears on screen. If you do not see the email, check your Spam or Promotions folder.',
    },
    {
      question: 'What is the free Clinic Referral Directory?',
      answer: `Every copy of the book comes with a free Clinic Referral Directory (mobile-friendly PDF) listing ${
        this.clinicCoverage || 'clinics'
      } you can contact for HIV testing, treatment and support. It is emailed to you with the book and opens on any phone or computer.`,
    },
    {
      question: 'Who is this book for?',
      answer: 'Anyone touched by HIV: people who have just been diagnosed, partners, parents and family members, young people, health workers, faith and community leaders, and anyone who wants the facts instead of rumours.',
    },
    {
      question: 'Is my purchase private?',
      answer: `Yes. Payment is processed securely by Paystack, and your bank statement will not mention HIV${
        isPlaceholder(PAYMENT_DESCRIPTOR) ? (isDevMode() ? ' (TODO: payment descriptor)' : '') : `: it will show "${PAYMENT_DESCRIPTOR}"`
      }. The book is a PDF you can read privately on your own phone, tablet or computer.`,
    },
    {
      question: 'Does an HIV diagnosis mean life is over?',
      answer: 'No. Drawing on years of clinical experience, Dr. Maryann explains how, with modern treatment and good care, people living with HIV live long, healthy and fulfilling lives, including work, marriage and children.',
    },
    {
      question: 'Is there a print or audiobook edition?',
      answer: 'The digital ebook (PDF) is available today. The audiobook is in production. Join the list below and you will be the first to hear when it, and any print edition, is ready.',
    },
  ];

  constructor() {
    if (typeof window === 'undefined') return;
    const timer = window.setInterval(() => this.now.set(Date.now()), 10_000);
    inject(DestroyRef).onDestroy(() => window.clearInterval(timer));
    afterNextRender(() => this.updateFloatingOffer());
    void this.loadAffiliate();
  }

  /** Remembers an affiliate link (?ref=code) for 30 days and looks up their payout account. */
  private async loadAffiliate(): Promise<void> {
    let code = '';
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('ref')?.trim().toLowerCase() ?? '';
      if (AFFILIATE_CODE_PATTERN.test(fromUrl)) {
        code = fromUrl;
        localStorage.setItem(AFFILIATE_STORAGE_KEY, JSON.stringify({ code, savedAt: Date.now() }));
      } else {
        const saved = JSON.parse(localStorage.getItem(AFFILIATE_STORAGE_KEY) ?? 'null') as { code?: string; savedAt?: number } | null;
        if (saved?.code && saved.savedAt && Date.now() - saved.savedAt < AFFILIATE_TTL_MS) {
          code = saved.code;
        }
      }
    } catch {}
    if (!code) return;

    try {
      const res = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/rpc/get_affiliate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_CONFIG.anonKey,
          Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
        },
        body: JSON.stringify({ p_code: code }),
      });
      const rows = (await res.json().catch(() => [])) as Affiliate[];
      if (res.ok && Array.isArray(rows) && rows[0]?.subaccount_code) {
        this.affiliate.set({ ...rows[0], commission_percent: Number(rows[0].commission_percent) });
      }
    } catch {
      // A failed lookup must never block a sale: the purchase simply goes ahead without a split.
    }
  }

  selectChapter(index: number): void {
    this.selectedChapter.set(index);
  }

  toggleFaq(index: number): void {
    this.openFaq.update(current => (current === index ? null : index));
  }

  scrollToSection(sectionId: string): void {
    if (typeof document === 'undefined') return;
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async joinWaitlist(): Promise<void> {
    if (this.waitlistSubmitting()) return;
    const normalizedEmail = this.waitlistEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      this.waitlistError.set('Please enter a valid email address.');
      return;
    }
    if (!this.waitlistConsent) {
      this.waitlistError.set('Please confirm you would like to receive updates and newsletters.');
      return;
    }

    this.waitlistError.set('');
    this.waitlistSubmitting.set(true);
    try {
      await this.newsletter.subscribeWaitlist(normalizedEmail, 'waitlist');      this.waitlistJoined.set(true);
    } catch (err) {
      this.waitlistError.set(
        err instanceof Error ? err.message : 'Unable to save your email right now. Please try again.',
      );
    } finally {
      this.waitlistSubmitting.set(false);
    }
  }

  openCheckout(): void {
    this.now.set(Date.now());
    this.offerExpanded.set(false);
    this.checkoutError.set('');
    this.paymentComplete.set(false);
    this.paymentReference.set('');
    this.downloadUrl.set('');
    this.guideUrl.set('');
    this.deliveryEmailed.set(false);
    this.deliveryError.set('');
    this.checkoutOpen.set(true);
  }

  /** Asks the server to verify the payment with Paystack and return a private download link. */
  async deliverBook(): Promise<void> {
    const reference = this.paymentReference();
    if (!reference || this.delivering()) return;

    this.delivering.set(true);
    this.deliveryError.set('');
    try {
      const res = await fetch(`${SUPABASE_CONFIG.url}/functions/v1/deliver-book`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_CONFIG.anonKey,
          Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
        },
        body: JSON.stringify({ reference }),
      });
      const body = (await res.json().catch(() => ({}))) as { downloadUrl?: string; guideUrl?: string; emailed?: boolean; error?: string };
      if (!res.ok || !body.downloadUrl) {
        throw new Error(body.error || 'We could not prepare your download yet.');
      }
      this.downloadUrl.set(body.downloadUrl);
      this.guideUrl.set(body.guideUrl ?? '');
      this.deliveryEmailed.set(Boolean(body.emailed));
    } catch (err) {
      this.deliveryError.set(err instanceof Error ? err.message : 'We could not prepare your download yet.');
    } finally {
      this.delivering.set(false);
    }
  }

  closeCheckout(): void {
    this.checkoutOpen.set(false);
  }

  expandOffer(): void {
    this.offerExpanded.set(true);
    // The pill is replaced by the card, so move keyboard focus with it.
    setTimeout(() => document.querySelector<HTMLElement>('.fr-float__min')?.focus());
  }

  collapseOffer(): void {
    this.offerExpanded.set(false);
    setTimeout(() => document.querySelector<HTMLElement>('.fr-float-pill')?.focus());
  }

  @HostListener('window:scroll')
  @HostListener('window:resize')
  updateFloatingOffer(): void {
    const heroOffer = document.querySelector('.fr-hero .fr-buy');
    const past = heroOffer ? heroOffer.getBoundingClientRect().bottom < 0 : window.scrollY > 700;
    if (past !== this.pastHero()) this.pastHero.set(past);

    // The email capture sits directly above the final CTA and the footer. Once its top enters the
    // viewport, everything below has its own call to action, so the floating offer gets out of the way.
    const endStart = document.getElementById('founding-readers') ?? document.querySelector('.fr-closing');
    const nearEnd = endStart ? endStart.getBoundingClientRect().top < window.innerHeight : false;
    if (nearEnd !== this.nearPageEnd()) {
      this.nearPageEnd.set(nearEnd);
      if (nearEnd) this.offerExpanded.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.checkoutOpen()) {
      this.closeCheckout();
    } else if (this.offerExpanded()) {
      this.collapseOffer();
    }
  }

  payForBook(): void {
    const name = this.buyerName.trim();
    const email = this.buyerEmail.trim();
    const phone = this.buyerPhone.trim();

    if (!name || !email || !phone) {
      this.checkoutError.set('Please enter your full name, email address, and phone number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.checkoutError.set('Please enter a valid email address.');
      return;
    }

    this.checkoutError.set('');
    this.now.set(Date.now());
    const ref = this.paystack.generateRef('BOOK-BTD');
    const amount = this.priceKobo();
    const affiliate = this.affiliate();
    const commission = affiliate ? Math.round(amount * affiliate.commission_percent / 100) : 0;
    const launched = this.paystack.pay({
      email,
      amount,
      ...(affiliate
        ? { subaccount: affiliate.subaccount_code, transactionCharge: amount - commission }
        : {}),
      name,
      phone,
      ref,
      metadata: {
        Book: 'Beyond The Diagnosis',
        Format: 'Digital Ebook (PDF)',
        Author: 'Dr. Maryann Lawani',
        'Payment Type': 'Book Purchase',
        ...(affiliate ? { Affiliate: affiliate.code } : {}),
      },
      onSuccess: (response) => {
        try {
          localStorage.setItem(
            'ms_last_book_purchase',
            JSON.stringify({
              reference: response.reference,
              name,
              email,
              phone,
              amount,
              paidAt: new Date().toISOString(),
            }),
          );
        } catch {}
        this.paymentReference.set(response.reference || ref);
        this.paymentComplete.set(true);
        this.checkoutOpen.set(true);
        void this.deliverBook();
      },
      onCancel: () => {
        this.checkoutError.set('Payment was cancelled. You can try again whenever you’re ready.');
      },
      onUnavailable: () => {
        this.checkoutError.set('Secure checkout could not load right now. Please check your connection or disable script blockers and try again.');
      },
    });

    if (!launched && !this.checkoutError()) {
      this.checkoutError.set('Unable to open payment window. Please try again.');
    }
  }
}
