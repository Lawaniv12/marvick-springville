import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrandCardData } from '../../core/models/brand-content.model';
import { BrandCardComponent } from '../../shared/components/brand-card/brand-card.component';
import { ContentCardComponent } from '../../shared/components/content-card/content-card.component';
import { FeaturedContentComponent } from '../../shared/components/featured-content/featured-content.component';
import { NewsletterSignupComponent } from '../../shared/components/newsletter-signup/newsletter-signup.component';
import { RevealOnScrollDirective } from '../../shared/directives/reveal-on-scroll.directive';
import { ParallaxDirective } from '../../shared/directives/parallax.directive';
import { FEATURED_CONTENT, SAMPLE_CONTENT } from '../../core/data/brand-data';
import { ContentItem } from '../../core/models/brand-content.model';

@Component({
  selector: 'app-gateway',
  standalone: true,
  imports: [
    RouterLink,
    BrandCardComponent,
    ContentCardComponent,
    FeaturedContentComponent,
    NewsletterSignupComponent,
    RevealOnScrollDirective,
    ParallaxDirective,
  ],
  templateUrl: './gateway.component.html',
  styleUrl: './gateway.component.scss',
})
export class GatewayComponent {
  readonly featured = [FEATURED_CONTENT.maryann, FEATURED_CONTENT.victor];
  readonly journal: ContentItem[] = [
    SAMPLE_CONTENT.maryann[0],
    SAMPLE_CONTENT.victor[0],
    SAMPLE_CONTENT.maryann[1],
  ];
  readonly resources: ContentItem[] = [
    SAMPLE_CONTENT.maryann[2],
    SAMPLE_CONTENT.victor[2],
  ];

  readonly brands: BrandCardData[] = [
    {
      name: 'Dr. Maryann Lawani',
      focus: 'Health, wellness & medical education',
      description: 'Explore approachable health education, books, resources, and consultation information.',
      href: '/dr-maryann',
      initial: 'M',
      theme: 'sage',
      topics: ['Health & wellness', 'Books', 'Consultations'],
      imageUrl: '/images/health-article.jpg',
      imageAlt: 'Editorial photograph of a health conversation; not a portrait of Dr. Maryann Lawani',
    },
    {
      name: 'Victor Lawani',
      focus: 'Personal growth, books & music',
      description: 'Discover ideas on Finding Your Edge, writing, articles, and music.',
      href: '/victor',
      initial: 'V',
      theme: 'plum',
      topics: ['Personal growth', 'Finding Your Edge', 'Music'],
      imageUrl: '/images/victor-editorial-photo.jpg',
      imageAlt: 'Editorial photograph of a handwritten page and pen; not a portrait of Victor Lawani',
    },
  ];

  articlePath(item: ContentItem): string {
    const brandPath = item.brand === 'maryann' ? '/dr-maryann' : '/victor';
    return item.slug ? `${brandPath}/articles/${item.slug}` : brandPath;
  }
}
