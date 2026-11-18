import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { BrandProfile, EditorialArticle } from '../../core/models/brand-content.model';
import { BRAND_PROFILES } from '../../core/data/brand-data';
import { EDITORIAL_ARTICLES } from '../../core/data/editorial-articles';
import { RevealOnScrollDirective } from '../../shared/directives/reveal-on-scroll.directive';

@Component({
  selector: 'app-article-detail',
  standalone: true,
  imports: [RouterLink, RevealOnScrollDirective],
  templateUrl: './article-detail.component.html',
  styleUrl: './article-detail.component.scss',
})
export class ArticleDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly titleService = inject(Title);

  readonly article = signal<EditorialArticle | null>(null);
  readonly brand = signal<BrandProfile | null>(null);

  ngOnInit() {
    const brandPath = this.route.snapshot.paramMap.get('brand');
    const slug = this.route.snapshot.paramMap.get('slug');
    const brandKey = brandPath === 'dr-maryann' ? 'maryann' : brandPath === 'victor' ? 'victor' : null;

    if (!brandKey || !slug) {
      void this.router.navigateByUrl('/', { replaceUrl: true });
      return;
    }

    const selectedBrand = BRAND_PROFILES[brandKey];
    const selectedArticle = EDITORIAL_ARTICLES.find(item => item.brand === brandKey && item.slug === slug);
    if (!selectedArticle) {
      void this.router.navigateByUrl(`${selectedBrand.path}#articles`, { replaceUrl: true });
      return;
    }

    this.brand.set(selectedBrand);
    this.article.set(selectedArticle);
    this.titleService.setTitle(`${selectedArticle.title} | ${selectedBrand.name}`);
  }
}
