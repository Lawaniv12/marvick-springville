import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ContentEntry, ContentKind } from '../../core/models/cms.model';
import { ContentDataService } from '../../core/services/content-data.service';
import { BookPaymentService } from '../../core/services/book-payment.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';

const HUB_KINDS: Record<string, ContentKind[]> = {
  guidance: ['action_plan', 'resource'],
  'action-plans': ['action_plan'],
  learn: ['article', 'resource'],
  stories: ['story'],
  resources: ['resource', 'book'],
};

const HUB_TITLES: Record<string, string> = {
  guidance: 'Health guidance',
  'action-plans': 'Action Plans',
  learn: 'Learn',
  stories: 'Stories',
  resources: 'Resources',
  about: 'About MarvicSpringville',
  contact: 'Contact',
  privacy: 'Privacy',
  disclaimer: 'Medical information disclaimer',
  book: 'Book details',
  'plan-detail': 'Action Plan',
};

@Component({
  selector: 'app-health-hub',
  standalone: true,
  imports: [RouterLink, DatePipe],
  templateUrl: './health-hub.component.html',
  styleUrl: './health-hub.component.scss',
})
export class HealthHubComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly contentService = inject(ContentDataService);
  private readonly payments = inject(BookPaymentService);
  readonly hubKey = this.route.snapshot.data['hub'] as string;
  readonly slug = this.route.snapshot.paramMap.get('slug');
  readonly title = HUB_TITLES[this.hubKey] ?? HUB_TITLES['guidance'];
  readonly items = signal<ContentEntry[]>([]);
  readonly detail = signal<ContentEntry | null>(null);
  readonly categories = signal<{ id: string; slug: string; name: string; description: string | null }[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly checkoutBusy = signal(false);

  async ngOnInit(): Promise<void> {
    if (this.slug) {
      await this.loadDetail();
      return;
    }
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      void this.loadListing(params.get('category'));
    });
  }

  private async loadDetail(): Promise<void> {
    try {
      this.detail.set(await this.contentService.getPublishedBySlug(this.slug!));
      if (!this.detail()) this.error.set('This content is not available.');
    } catch (error) {
      console.error('Unable to load published health content:', error);
      this.error.set('Content is temporarily unavailable. Please try again later.');
    } finally {
      this.loading.set(false);
    }
  }

  private async loadListing(categorySlug: string | null): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      if (this.hubKey === 'guidance') {
        const categories = await this.contentService.listActiveCategories('situation');
        this.categories.set(categories);
        const category = categories.find(item => item.slug === categorySlug);
        this.items.set(await this.contentService.listPublished(
          HUB_KINDS['guidance'],
          100,
          category?.id,
        ));
      } else {
        const kinds = HUB_KINDS[this.hubKey] ?? [];
        if (kinds.length) this.items.set(await this.contentService.listPublished(kinds, 100));
      }
    } catch (error) {
      console.error('Unable to load published health content:', error);
      this.error.set('Content is temporarily unavailable. Please try again later.');
    } finally {
      this.loading.set(false);
    }
  }

  routeFor(entry: ContentEntry): string {
    const section: Record<ContentKind, string> = {
      article: 'learn',
      story: 'stories',
      action_plan: 'action-plans',
      resource: 'resources',
      book: 'book',
    };
    return `/${section[entry.kind]}/${entry.slug}`;
  }

  async buyBook(): Promise<void> {
    const book = this.detail();
    if (!book) return;
    this.checkoutBusy.set(true);
    this.error.set('');
    try {
      await this.payments.checkout(book.slug);
    } catch (error) {
      console.error('Book checkout could not start:', error);
      this.error.set(error instanceof Error ? error.message : 'Checkout is temporarily unavailable.');
      this.checkoutBusy.set(false);
    }
  }
}
