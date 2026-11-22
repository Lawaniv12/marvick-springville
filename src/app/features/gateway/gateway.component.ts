import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentCategory, ContentEntry, ContentKind } from '../../core/models/cms.model';
import { ContentDataService } from '../../core/services/content-data.service';
import { HealthCardComponent } from '../../shared/components/health-card/health-card.component';
import { NewsletterSignupComponent } from '../../shared/components/newsletter-signup/newsletter-signup.component';

@Component({
  selector: 'app-gateway',
  standalone: true,
  imports: [RouterLink, HealthCardComponent, NewsletterSignupComponent],
  templateUrl: './gateway.component.html',
})
export class GatewayComponent implements OnInit {
  private readonly contentService = inject(ContentDataService);
  readonly situations = signal<ContentCategory[]>([]);
  readonly actionPlans = signal<ContentEntry[]>([]);
  readonly discovery = signal<ContentEntry[]>([]);
  readonly books = signal<ContentEntry[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  async ngOnInit(): Promise<void> {
    try {
      const [situations, plans, discovery, books] = await Promise.all([
        this.contentService.listActiveCategories('situation'),
        this.contentService.listPublished(['action_plan'], 4),
        this.contentService.listPublished(['article', 'story', 'resource'], 3),
        this.contentService.listPublished(['book'], 1),
      ]);
      this.situations.set(situations);
      this.actionPlans.set(plans);
      this.discovery.set(discovery);
      this.books.set(books);
    } catch (error) {
      console.error('Unable to load homepage content:', error);
      this.error.set('Health guidance is temporarily unavailable. Please try again later.');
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
}
