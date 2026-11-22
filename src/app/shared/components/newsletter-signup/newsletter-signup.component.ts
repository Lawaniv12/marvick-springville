import { Component, Input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-newsletter-signup',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './newsletter-signup.component.html',
  styleUrl: './newsletter-signup.component.scss',
})
export class NewsletterSignupComponent {
  @Input() brandName = 'MarvicSpringville';
  emailAddress = '';
  consentGiven = false;
  readonly submitted = signal(false);
  readonly error = signal('');

  submit() {
    const email = this.emailAddress.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.error.set('Enter a valid email address.');
      return;
    }
    if (!this.consentGiven) {
      this.error.set('Please confirm that you agree to receive health guidance.');
      return;
    }

    try {
      const saved = JSON.parse(localStorage.getItem('ms_newsletter_preferences') ?? '[]');
      const preferences = Array.isArray(saved) ? saved : [];
      const existing = preferences.find((item: { email?: string }) =>
        item.email?.toLowerCase() === email.toLowerCase()
      );
      if (!existing) {
        preferences.push({ email, consent: true, createdAt: new Date().toISOString() });
        localStorage.setItem('ms_newsletter_preferences', JSON.stringify(preferences));
      }
      this.error.set('');
      this.submitted.set(true);
    } catch {
      this.error.set('We could not save your preference on this device.');
    }
  }
}
