import { afterNextRender, Component, computed, DestroyRef, ElementRef, HostListener, inject, NgZone, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NewsletterService } from '../../core/services/newsletter.service';
import { PaystackService } from '../../core/services/paystack.service';
import { BookCheckoutService } from '../../core/services/book-checkout.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SUPABASE_CONFIG } from '../../core/config/supabase.config';
import {
  BOOK_LAUNCH_AT,
  BOOK_PRICE_KOBO,
  bookPriceKoboAt,
  formatNaira,
} from '../../core/config/book-pricing';
import { RevealOnScrollDirective } from '../../shared/directives/reveal-on-scroll.directive';

const AFFILIATE_STORAGE_KEY = 'ms_affiliate';
const AFFILIATE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // a referral counts for 30 days
const AFFILIATE_CODE_PATTERN = /^[a-z0-9-]{2,40}$/;
const CHECKOUT_UNAVAILABLE_MESSAGE =
  'Secure checkout could not load right now. Please check your connection or disable script blockers and try again.';

interface Affiliate {
  code: string;
  name: string;
  subaccount_code: string;
  commission_percent: number;
}

interface ChapterPreview {
  number: string;
  title: string;
  fullTitle: string;
  summary: string;
  quote: string;
  excerpt: string;
}

interface Learning {
  title: string;
  detail: string;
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
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);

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
  readonly offerMinimized = signal(false);
  /** The floating offer appears once the hero's offer card has scrolled out of view. */
  readonly pastHero = signal(false);
  /** Turn on once the "Why I wrote this book" video is uploaded (and update the embed URL in the template). */
  readonly showAuthorVideo = true;
  /** The YouTube player is only loaded once the visitor presses play (it weighs ~1 MB). */
  readonly videoPlaying = signal(false);
  /** True while Paystack's script is still loading after "Pay" was pressed. */
  readonly startingPayment = signal(false);

  /** Ticks every second for the launch countdown and the automatic price change. */
  readonly now = signal(Date.now());
  readonly isPrelaunch = computed(() => this.now() < BOOK_LAUNCH_AT);
  readonly priceKobo = computed(() => bookPriceKoboAt(this.now()));
  readonly regularPrice = formatNaira(BOOK_PRICE_KOBO);
  readonly countdown = computed(() => {
    const ms = Math.max(0, BOOK_LAUNCH_AT - this.now());
    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      days: pad(Math.floor(ms / 86_400_000)),
      hours: pad(Math.floor(ms / 3_600_000) % 24),
      minutes: pad(Math.floor(ms / 60_000) % 60),
      seconds: pad(Math.floor(ms / 1000) % 60),
    };
  });
  readonly affiliate = signal<Affiliate | null>(null);

  get bookPrice(): string {
    return formatNaira(this.priceKobo());
  }

  get savings(): string {
    return formatNaira(BOOK_PRICE_KOBO - this.priceKobo());
  }

  get buyerFirstName(): string {
    return this.buyerName.trim().split(/\s+/)[0] ?? '';
  }

  waitlistEmail = '';
  waitlistConsent = false;
  buyerName = '';
  buyerEmail = '';
  buyerPhone = '';

  /** Drawn from the manuscript (preface, introduction, chapters 1–5). Quotes are verbatim. */
  readonly chapters: ChapterPreview[] = [
    {
      number: 'Chapter One',
      title: 'Beyond the Stigma',
      fullTitle: 'Beyond the Stigma: The Truth About HIV, a Story from the Clinic',
      summary: 'What HIV is, the misconception that does the most harm, and a story from the clinic.',
      quote: '“As healthcare professionals, we must treat the infection. But we must also recognize the person living with it.”',
      excerpt: 'It opens in Dr. Maryann’s clinic, with a husband, a wife and a diagnosis that changed their day. From there: what HIV is and how it affects the immune system, why HIV is not the same as AIDS, and why no one can tell how a person acquired HIV just by looking at them.',
    },
    {
      number: 'Chapter Two',
      title: 'How HIV Spreads, and How It Doesn’t',
      fullTitle: 'How HIV Spreads—And How It Doesn’t',
      summary: 'The real routes of transmission, and the everyday contact that is safe.',
      quote: '“HIV transmission requires specific exposures. It’s not casual. It’s not airborne.”',
      excerpt: 'Sex, shared razors and blades, blood transfusions, accidents and pregnancy, explained plainly. Alongside them, the long list of things that cannot pass HIV on: hugs, shared plates, toilets, swimming pools and mosquito bites.',
    },
    {
      number: 'Chapter Three',
      title: 'Prevention and Protection',
      fullTitle: 'Prevention and Protection: PrEP, PEP, and Smart Choices',
      summary: 'PEP, PrEP, condoms, testing, and where to find services in Nigeria.',
      quote: '“The 72-hour limit is not a reason to wait. Every hour matters.”',
      excerpt: 'What to do after a possible exposure, step by step. Who should consider PrEP and what starting it involves, how couples with different HIV statuses protect each other, and where to look for PrEP and PEP services in Nigeria.',
    },
    {
      number: 'Chapter Four',
      title: 'Living with HIV',
      fullTitle: 'Living with HIV: From Diagnosis to Thriving',
      summary: 'Diagnosis day, test results, treatment, relationships, children and who to tell.',
      quote: '“I want to tell you something right now, before we go any further: your life is not over.”',
      excerpt: 'Written for anyone who has just heard “You have tested positive.” What happens at the clinic, CD4 count and viral load explained, starting treatment, side effects, taking medicine every day, work, love, having children, and deciding who to tell.',
    },
    {
      number: 'Chapter Five',
      title: 'A Call to Action',
      fullTitle: 'A Call to Action—Changing Hearts, Saving Lives',
      summary: 'Where stigma comes from, and what each of us can do about it.',
      quote: '“HIV is not a moral failing. It is not a curse.”',
      excerpt: 'A doctor’s view from behind the clinic walls, the challenges and progress in Nigeria, and practical steps for families, couples, pregnant women, faith leaders, employers, teachers and people living with HIV.',
    },
  ];

  /** "What you'll learn": each item maps to a section of the manuscript. */
  readonly learnings: Learning[] = [
    {
      title: 'How HIV spreads, and how it doesn’t',
      detail: 'Why hugs, shared plates, toilets and mosquito bites cannot pass HIV on, and where the real risks are, from shared blades to blood exposures.',
    },
    {
      title: 'What to do after a possible exposure',
      detail: 'What PEP is, why it should start as soon as possible and within 72 hours, and what happens when you ask for it.',
    },
    {
      title: 'Whether PrEP could be right for you',
      detail: 'Who PrEP is for, the tests involved in starting it, and why it has to be taken as prescribed.',
    },
    {
      title: 'What happens on the day of diagnosis',
      detail: 'Testing, confirmation and counselling, and how to take in difficult news one step at a time.',
    },
    {
      title: 'Your test results, explained',
      detail: 'What CD4 count and viral load measure, what “undetectable” really means, and why U=U matters for you and your partner.',
    },
    {
      title: 'Living well on treatment',
      detail: 'How antiretroviral therapy works, what to do about side effects, and practical ways to take your medicine every day.',
    },
    {
      title: 'Love, marriage and children',
      detail: 'How couples with different HIV statuses build a life together, and how care in pregnancy greatly reduces the risk of passing HIV to a baby.',
    },
    {
      title: 'Who to tell, and how',
      detail: 'Thinking through telling a partner, family, friends or colleagues, safely and at your own pace.',
    },
    {
      title: 'How to stand against stigma',
      detail: 'What families, faith leaders, employers and teachers can do, including the protections in Nigeria’s HIV and AIDS (Anti-Discrimination) Act 2014.',
    },
  ];

  readonly faqs: BookFaq[] = [
    {
      question: 'How and when will I receive the book?',
      answer: 'Straight after payment. As soon as your payment is confirmed, we email the book to you as a PDF attachment, together with your free Clinic Referral Directory. It usually arrives within a few minutes. A download button also appears on screen, so you can start reading immediately. If you can’t find the email, check your Spam or Promotions folder.',
    },
    {
      question: 'What exactly do I get?',
      answer: 'The complete ebook: a 70-page PDF with a preface, an introduction and five chapters, which you can read on any phone, tablet or computer. You also get the Clinic Referral Directory, a mobile-friendly PDF. It is a one-time payment, with no subscription.',
    },
    {
      question: 'Is my purchase private?',
      answer: 'Yes. You pay on Paystack’s secure checkout, so your card or bank details are never entered on this website. The book arrives in your own inbox as a PDF, so you can read it privately on your own device.',
    },
    {
      question: 'Who is this book for?',
      answer: 'Anyone touched by HIV: people who have just been diagnosed, partners, parents and other family members, young people, health workers, teachers, employers, and faith and community leaders. You don’t need any medical background to understand it.',
    },
    {
      question: 'I may have been exposed to HIV. Will this book help?',
      answer: 'Please don’t wait to read a book first. Go to a hospital or HIV service today and ask for an urgent PEP assessment: PEP should be started as soon as possible, and no later than 72 hours after a possible exposure. Chapter Three explains PEP and what to expect, and is worth reading afterwards.',
    },
    {
      question: 'Does the book replace my doctor’s advice?',
      answer: 'No. It is written to help you understand HIV and make sense of conversations with your healthcare team, not to replace them. Please don’t start, stop or change any treatment without speaking to a qualified health professional.',
    },
    {
      question: 'What is the Clinic Referral Directory?',
      answer: 'A mobile-friendly PDF listing 829 clinics across 33 states and the FCT that you can contact for HIV testing, treatment and support, included free with every copy. It is emailed with the book and opens on any phone or computer: tap your state to jump to it, and tap a number to call.',
    },
    {
      question: 'What if my email doesn’t arrive?',
      answer: 'Check your Spam or Promotions folder first. If it still hasn’t arrived within 30 minutes, email hello@marvicspringville.com with your payment reference (shown on screen after payment) and we will send your book.',
    },
    {
      question: 'Is there a print or audiobook edition?',
      answer: 'Not yet. The digital edition is available today. The audiobook is in production: join the update list at the bottom of this page to hear when it, or any print edition, is ready.',
    },
  ];

  constructor() {
    // The header's "Get the book" button asks for the same checkout as the buttons on this page.
    inject(BookCheckoutService).openRequests$
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.openCheckout());
    // Decide on first paint whether the phone buy bar is needed (hero button below the screen).
    afterNextRender(() => {
      this.onScroll();
      this.setUpBookTilt();
    });
    if (typeof window === 'undefined') return;
    const timer = window.setInterval(() => this.now.set(Date.now()), 1000);
    this.destroyRef.onDestroy(() => window.clearInterval(timer));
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

  /**
   * Restrained 3D tilt of the hero book following the mouse. Mouse/trackpad only (not touch), off for
   * reduced motion, and run outside Angular so pointer moves never trigger change detection.
   */
  private setUpBookTilt(): void {
    const stage = this.host.nativeElement.querySelector<HTMLElement>('.hero__stage');
    const book = stage?.querySelector<HTMLElement>('.book3d');
    if (!stage || !book) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let frame = 0;
    const onMove = (event: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      const x = Math.min(Math.max((event.clientX - rect.left) / rect.width - 0.5, -0.5), 0.5);
      const y = Math.min(Math.max((event.clientY - rect.top) / rect.height - 0.5, -0.5), 0.5);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        book.style.setProperty('--ry', `${(x * 16).toFixed(2)}deg`);
        book.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`);
        book.style.setProperty('--glare', `${(30 + x * 60).toFixed(1)}%`);
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(frame);
      book.style.removeProperty('--ry');
      book.style.removeProperty('--rx');
      book.style.removeProperty('--glare');
    };
    this.zone.runOutsideAngular(() => {
      stage.addEventListener('pointermove', onMove, { passive: true });
      stage.addEventListener('pointerleave', onLeave);
    });
    this.destroyRef.onDestroy(() => {
      cancelAnimationFrame(frame);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerleave', onLeave);
    });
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
      await this.newsletter.subscribeWaitlist(normalizedEmail, 'waitlist');
      this.waitlistJoined.set(true);
    } catch (err) {
      this.waitlistError.set(
        err instanceof Error ? err.message : 'Unable to save your email right now. Please try again.',
      );
    } finally {
      this.waitlistSubmitting.set(false);
    }
  }

  openCheckout(): void {
    this.checkoutError.set('');
    this.paymentComplete.set(false);
    this.paymentReference.set('');
    this.downloadUrl.set('');
    this.guideUrl.set('');
    this.deliveryEmailed.set(false);
    this.deliveryError.set('');
    this.checkoutOpen.set(true);
    // Fetch Paystack's script while the buyer fills in the form, so "Pay" opens instantly.
    void this.paystack.load();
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

  @HostListener('window:scroll')
  @HostListener('window:resize')
  onScroll(): void {
    // The floating offer and mobile buy bar appear once the hero's buy button has scrolled away.
    // On phones the bar also shows while that button is still below the screen (small phones,
    // browser toolbars), so a buy button is always within reach. The desktop float card is unaffected.
    const heroOffer = document.querySelector('.hero__action');
    let past = window.scrollY > 700;
    if (heroOffer) {
      const rect = heroOffer.getBoundingClientRect();
      past = rect.bottom < 0 || (rect.top > window.innerHeight && window.innerWidth <= 760);
    }
    if (past !== this.pastHero()) this.pastHero.set(past);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.checkoutOpen()) {
      this.closeCheckout();
    }
  }

  async payForBook(): Promise<void> {
    if (this.startingPayment()) return;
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
    // Paystack's script loads on demand; wait for it so a double tap can't open two checkouts.
    this.startingPayment.set(true);
    const ready = await this.paystack.load();
    this.startingPayment.set(false);
    if (!ready) {
      this.checkoutError.set(CHECKOUT_UNAVAILABLE_MESSAGE);
      return;
    }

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
        this.checkoutError.set(CHECKOUT_UNAVAILABLE_MESSAGE);
      },
    });

    if (!launched && !this.checkoutError()) {
      this.checkoutError.set('Unable to open payment window. Please try again.');
    }
  }
}
