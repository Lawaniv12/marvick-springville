import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-content-card',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './content-card.component.html',
  styleUrl: './content-card.component.scss',
})
export class ContentCardComponent {
  @Input({ required: true }) eyebrow!: string;
  @Input({ required: true }) title!: string;
  @Input({ required: true }) description!: string;
  @Input() status = 'Coming soon';
  @Input() imageUrl = '';
  @Input() imageAlt = '';
  @Input() meta = '';
  @Input() route = '';
  @Input() linkFragment = 'articles';
  @Input() linkLabel = 'Explore this story';
}
