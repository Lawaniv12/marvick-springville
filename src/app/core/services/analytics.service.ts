import { Injectable, inject } from '@angular/core';
import { RuntimeConfigService } from './runtime-config.service';

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private initialized = false;
  private clarityStarted = false;
  private clarityStopped = false;
  private readonly config = inject(RuntimeConfigService);

  initialize(): void {
    if (this.initialized || typeof document === 'undefined') return;
    this.initialized = true;
    const { googleAnalyticsId, clarityProjectId } = this.config.value();
    if (googleAnalyticsId) this.loadGoogleAnalytics(googleAnalyticsId);
    if (clarityProjectId && window.location.pathname === '/' && !window.location.search) {
      this.loadClarity(clarityProjectId);
      this.clarityStarted = true;
    }
  }

  trackPageView(url: string): void {
    if (!this.initialized) return;
    const path = url.split('?')[0].split('#')[0];
    if (this.clarityStarted && path !== '/' && !this.clarityStopped) {
      const win = window as Window & { clarity?: (...args: unknown[]) => void };
      win.clarity?.('consent', false);
      this.clarityStopped = true;
    }
    const pagePath = ['/', '/guidance', '/action-plans', '/learn', '/stories', '/resources', '/about'].includes(path)
      ? path
      : '/content-detail';
    const win = window as Window & { gtag?: (...args: unknown[]) => void };
    win.gtag?.('event', 'page_view', {
      page_path: pagePath,
      page_title: 'MarvicSpringville',
      page_location: `${window.location.origin}${pagePath}`,
    });
  }

  private loadGoogleAnalytics(id: string): void {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(script);
    const win = window as Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
    win.dataLayer = win.dataLayer ?? [];
    win.gtag = (...args: unknown[]) => win.dataLayer?.push(args);
    win.gtag('js', new Date());
    win.gtag('config', id, { anonymize_ip: true, send_page_view: false });
  }

  private loadClarity(projectId: string): void {
    const script = document.createElement('script');
    script.text = `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y)})(window,document,"clarity","script","${projectId.replace(/[^a-zA-Z0-9_-]/g, '')}");`;
    document.head.appendChild(script);
  }
}
