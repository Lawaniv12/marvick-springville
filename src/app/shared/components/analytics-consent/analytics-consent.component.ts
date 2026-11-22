import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs';
import { AnalyticsService } from '../../../core/services/analytics.service';

@Component({
  selector: 'app-analytics-consent',
  standalone: true,
  template: `
    @if (visible()) {
      <aside class="analytics-consent" role="dialog" aria-label="Analytics preferences">
        <p>With your permission, we use Google Analytics and Microsoft Clarity to understand how people use this site. These tools are optional.</p>
        <div>
          <button type="button" (click)="choose(false)">Decline</button>
          <button type="button" (click)="choose(true)">Accept analytics</button>
        </div>
      </aside>
    }
  `,
  styles: [`
    .analytics-consent { position: fixed; z-index: 10000; right: 1rem; bottom: 1rem; display: flex; max-width: 720px; align-items: center; gap: 1.2rem; padding: 1rem 1.2rem; border: 1px solid #dce5dc; border-radius: 14px; background: #fff; box-shadow: 0 8px 40px #15301c26; }
    p { margin: 0; color: #43574a; font-size: .82rem; line-height: 1.55; }
    .analytics-consent div { display: flex; flex: 0 0 auto; gap: .5rem; }
    button { min-height: 38px; padding: .5rem .75rem; border: 1px solid #cbd9ce; border-radius: 8px; background: white; color: #31503c; cursor: pointer; font-weight: 650; }
    button:last-child { border-color: #365e4b; background: #365e4b; color: white; }
    @media (max-width: 600px) { .analytics-consent { left: .75rem; right: .75rem; align-items: stretch; flex-direction: column; } .analytics-consent div { justify-content: flex-end; } }
  `],
})
export class AnalyticsConsentComponent implements OnInit {
  private readonly analytics = inject(AnalyticsService);
  private readonly router = inject(Router);
  readonly visible = signal(false);

  ngOnInit(): void {
    const preference = localStorage.getItem('ms_analytics_consent');
    this.visible.set(preference === null);
    if (preference === 'accepted') {
      this.analytics.initialize();
      this.analytics.trackPageView(this.router.url);
    }
    this.router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(event => this.analytics.trackPageView(event.urlAfterRedirects));
  }

  choose(accepted: boolean): void {
    localStorage.setItem('ms_analytics_consent', accepted ? 'accepted' : 'declined');
    this.visible.set(false);
    if (accepted) {
      this.analytics.initialize();
      this.analytics.trackPageView(this.router.url);
    }
  }
}
