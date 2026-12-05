import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-newsletter-signup',
  standalone: true,
  imports: [],
  templateUrl: './newsletter-signup.component.html',
  styleUrl: './newsletter-signup.component.scss',
})
export class NewsletterSignupComponent {
  @Input() brandName = 'MarvicSpringville';
}
