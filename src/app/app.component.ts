import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationCancel, NavigationEnd, NavigationError, Router, RouterOutlet } from '@angular/router';
import { filter, take } from 'rxjs';
import { FooterComponent } from './shared/components/footer/footer.component';
import { NavbarComponent } from './shared/components/navbar/navbar.component';

/** Longest we wait for web fonts before revealing the page anyway. */
const FONT_WAIT_MS = 1200;

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, FooterComponent, NavbarComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  title = 'marvick-springville-ltd';
  readonly appReady = signal(true);

  constructor() {
    if (typeof document === 'undefined') return;
    // The landing page is loaded separately after the app starts, so wait for the first navigation
    // to finish (its page is then on screen) before removing the loader from index.html.
    inject(Router).events
      .pipe(
        filter(e => e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError),
        take(1),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(() => void hideAppLoader());
  }
}

async function hideAppLoader(): Promise<void> {
  const loader = document.getElementById('app-loader');
  if (!loader) return;
  // Let the page paint, and give the fonts a moment so the text doesn't visibly change style.
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await Promise.race([document.fonts?.ready, new Promise(resolve => setTimeout(resolve, FONT_WAIT_MS))]);
  loader.classList.add('is-hidden');
  loader.setAttribute('aria-hidden', 'true');
  setTimeout(() => loader.remove(), 400);
}
