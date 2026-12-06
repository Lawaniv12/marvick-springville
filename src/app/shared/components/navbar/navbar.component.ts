import { Component, DestroyRef, HostListener, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';

interface NavigationItem {
  label: string;
  route: string;
  emphasis?: boolean;
  fragment?: string;
}

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.scss'],
})
export class NavbarComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly scrolled = signal(false);
  readonly menuOpen = signal(false);
  readonly activePath = signal('/');
  readonly activeFragment = signal<string | null>(null);

  readonly links: NavigationItem[] = [
    { label: 'Inside the Book', route: '/', fragment: 'chapters-title' },
    { label: 'Meet the Author', route: '/', fragment: 'author-title' },
    { label: 'Health Guidance', route: '/guidance' },
    { label: 'Get Your Copy', route: '/', fragment: 'book', emphasis: true },
  ];

  ngOnInit(): void {
    this.syncRouteState();
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.closeMenu();
        this.syncRouteState();
      });

    this.route.fragment
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(fragment => {
        if (fragment) this.activeFragment.set(fragment);
      });
  }

  private syncRouteState(): void {
    const cleanUrl = this.router.url.split('#')[0].split('?')[0] || '/';
    this.activePath.set(cleanUrl);
    if (cleanUrl !== '/') {
      this.activeFragment.set(null);
    } else {
      this.updateActiveSectionFromScroll();
    }
  }

  private updateActiveSectionFromScroll(): void {
    if (typeof window === 'undefined' || this.activePath() !== '/') return;
    const offset = window.scrollY + 180;
    const chaptersEl = document.getElementById('chapters-title');
    const authorEl = document.getElementById('author-title');

    if (chaptersEl && offset >= chaptersEl.getBoundingClientRect().top + window.scrollY) {
      this.activeFragment.set('chapters-title');
    } else if (authorEl && offset >= authorEl.getBoundingClientRect().top + window.scrollY) {
      this.activeFragment.set('author-title');
    } else {
      this.activeFragment.set(null);
    }
  }

  isLinkActive(link: NavigationItem): boolean {
    if (link.emphasis) return false;
    const currentPath = this.activePath();
    if (link.fragment) {
      return currentPath === link.route && this.activeFragment() === link.fragment;
    }
    return currentPath === link.route || currentPath.startsWith(`${link.route}/`);
  }

  @HostListener('window:scroll')
  onScroll(): void {
    this.scrolled.set(window.scrollY > 36);
    if (this.activePath() === '/') {
      this.updateActiveSectionFromScroll();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.menuOpen()) {
      this.closeMenu();
    }
  }

  toggleMenu(): void {
    this.menuOpen.update(value => !value);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }
}
