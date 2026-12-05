import { Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
import { BrandKey, ContentItem } from '../models/brand-content.model';
import { FEATURED_CONTENT, SAMPLE_CONTENT } from '../data/brand-data';
import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class BrandContentService {
  constructor(private readonly supabase: SupabaseService) {}

  getFeaturedBook(brand: BrandKey): ContentItem {
    return FEATURED_CONTENT[brand];
  }

  fetchPublishedContent(brand: BrandKey): Observable<ContentItem[]> {
    return this.supabase.fetchPublishedContent(
      brand === 'maryann' ? 'dr-maryann' : 'victor',
      brand,
    ).pipe(
      map(items => items.length ? items : SAMPLE_CONTENT[brand]),
      catchError(() => of(SAMPLE_CONTENT[brand])),
    );
  }
}
