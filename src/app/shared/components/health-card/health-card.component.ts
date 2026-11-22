import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-health-card',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './health-card.component.html',
  styleUrl: './health-card.component.scss',
})
export class HealthCardComponent {
  @Input() variant: 'situation' | 'plan' | 'content' | 'resource' = 'content';
  @Input() eyebrow = '';
  @Input() title = '';
  @Input() description = '';
  @Input() icon = '→';
  @Input() anchorId = '';
  @Input() route = '/';
  @Input() fragment = '';
  @Input() imageUrl = '';
  @Input() imageAlt = '';
  @Input() actionLabel = 'Explore';
}
