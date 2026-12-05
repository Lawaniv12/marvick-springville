import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BrandKey, BrandProfile, ContentItem } from '../../../core/models/brand-content.model';
import { BrandContentService } from '../../../core/services/brand-content.service';
import { BrandHeroComponent } from '../../../shared/components/brand-hero/brand-hero.component';
import { ContentCardComponent } from '../../../shared/components/content-card/content-card.component';
import { CtaSectionComponent } from '../../../shared/components/cta-section/cta-section.component';
import { FeaturedContentComponent } from '../../../shared/components/featured-content/featured-content.component';
import { BRAND_PROFILES } from '../../../core/data/brand-data';
import { RevealOnScrollDirective } from '../../../shared/directives/reveal-on-scroll.directive';

@Component({
  selector: 'app-brand-home',
  standalone: true,
  imports: [BrandHeroComponent, ContentCardComponent, CtaSectionComponent, FeaturedContentComponent, RevealOnScrollDirective],
  templateUrl: './brand-home.component.html',
  styleUrl: './brand-home.component.scss',
})
export class BrandHomeComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly content = inject(BrandContentService);
  readonly brand: BrandProfile;
  readonly featuredBook: ContentItem;
  readonly isMaryann: boolean;
  readonly contentItems = signal<ContentItem[]>([]);
  readonly contentState = signal<'loading' | 'ready' | 'error'>('loading');
  readonly articles = computed(() => this.contentItems().filter(item => item.type === 'article').slice(0, 3));
  readonly resources = computed(() => this.contentItems().filter(item => item.type === 'resource').slice(0, 3));
  readonly music = computed(() => this.contentItems().filter(item => item.type === 'music').slice(0, 3));
  readonly featuredBookItem = signal<ContentItem | null>(null);

  articlePath(article: ContentItem): string {
    return article.slug ? `${this.brand.path}/articles/${article.slug}` : this.brand.path;
  }

  constructor() {
    const routeBrand = this.route.snapshot.data['brand'];
    const key: BrandKey = routeBrand === 'victor' ? 'victor' : 'maryann';
    this.brand = BRAND_PROFILES[key];
    this.featuredBook = this.content.getFeaturedBook(key);
    this.featuredBookItem.set(this.featuredBook);
    this.isMaryann = key === 'maryann';
  }

  ngOnInit() {
    this.content.fetchPublishedContent(this.brand.key).subscribe({
      next: items => {
        this.contentItems.set(items);
        const book = items.find(item => item.type === 'book' && item.isFeatured);
        if (book) this.featuredBookItem.set(book);
        this.contentState.set('ready');
      },
      error: () => this.contentState.set('error'),
    });
  }
}
