import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrandCardData } from '../../../core/models/brand-content.model';

@Component({
  selector: 'app-brand-card',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './brand-card.component.html',
  styleUrl: './brand-card.component.scss',
})
export class BrandCardComponent {
  @Input({ required: true }) brand!: BrandCardData;
}
