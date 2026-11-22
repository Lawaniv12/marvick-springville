import { Component, Input, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SupabaseClientService } from '../../../core/services/supabase-client.service';

@Component({
  selector: 'app-newsletter-signup',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './newsletter-signup.component.html',
  styleUrl: './newsletter-signup.component.scss',
})
export class NewsletterSignupComponent {
  private readonly supabase = inject(SupabaseClientService);
  @Input() brandName = 'MarvicSpringville';
  emailAddress = '';
  consentGiven = false;
  readonly busy = signal(false);
  readonly submitted = signal(false);
  readonly error = signal('');

  async submit(): Promise<void> {
    const email = this.emailAddress.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.error.set('Enter a valid email address.');
      return;
    }
    if (!this.consentGiven) {
      this.error.set('Please confirm that you agree to receive email updates.');
      return;
    }
    if (!this.supabase.client) {
      this.error.set('Newsletter sign-up is temporarily unavailable.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const { error } = await this.supabase.client.functions.invoke('newsletter-subscribe', {
        body: { email, consent: true, source: 'website' },
      });
      if (error) throw error;
      this.submitted.set(true);
    } catch (error) {
      console.error('Newsletter subscription failed:', error);
      this.error.set('We could not complete your subscription. Please try again later.');
    } finally {
      this.busy.set(false);
    }
  }
}
