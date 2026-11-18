import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrandProfile } from '../../../core/models/brand-content.model';
import { RevealOnScrollDirective } from '../../directives/reveal-on-scroll.directive';
import { ParallaxDirective } from '../../directives/parallax.directive';

@Component({
  selector: 'app-brand-hero',
  standalone: true,
  imports: [RouterLink, RevealOnScrollDirective, ParallaxDirective],
  templateUrl: './brand-hero.component.html',
  styleUrl: './brand-hero.component.scss',
})
export class BrandHeroComponent {
  @Input({ required: true }) brand!: BrandProfile;
  @Input({ required: true }) actionLabel!: string;
  @Input({ required: true }) actionFragment!: string;
}
