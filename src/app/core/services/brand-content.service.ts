import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BrandKey, ContentItem } from '../models/brand-content.model';
import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class BrandContentService {
  constructor(private readonly supabase: SupabaseService) {}

  fetchPublishedContent(brand: BrandKey): Observable<ContentItem[]> {
    return this.supabase.fetchPublishedContent(
      brand === 'maryann' ? 'dr-maryann' : 'victor',
      brand,
    );
  }
}
