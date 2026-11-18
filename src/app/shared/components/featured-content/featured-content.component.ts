import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentItem } from '../../../core/models/brand-content.model';

@Component({
  selector: 'app-featured-content',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './featured-content.component.html',
  styleUrl: './featured-content.component.scss',
})
export class FeaturedContentComponent {
  @Input({ required: true }) item!: ContentItem;
  @Input({ required: true }) brandPath!: string;
}
