import { Component, computed, DestroyRef, HostListener, inject, OnInit, signal } from '@angular/core';
import { ViewportScroller } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { bookPriceKoboAt, formatNaira } from '../../../core/config/book-pricing';
import { BookCheckoutService } from '../../../core/services/book-checkout.service';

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
  private readonly bookCheckout = inject(BookCheckoutService);

  constructor() {
    // Section links scroll below the fixed header instead of under it.
    inject(ViewportScroller).setOffset([0, 96]);
  }

  readonly scrolled = signal(false);
  readonly menuOpen = signal(false);
  readonly activePath = signal('/');
  readonly activeFragment = signal<string | null>(null);

  /** The book sales page gets a focused header: brand, two in-page links and the buy button. */
  readonly isBookPage = computed(() => this.activePath() === '/');
  readonly bookPrice = formatNaira(bookPriceKoboAt(Date.now()));
  readonly bookLinks: NavigationItem[] = [
    { label: 'Inside the book', route: '/', fragment: 'chapters-title' },
    { label: 'The author', route: '/', fragment: 'author-title' },
  ];

  /** Opens the book page's own checkout (same flow as the hero button). */
  buyBook(): void {
    this.closeMenu();
    this.bookCheckout.open();
  }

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
    // Highlight the link for the section being read: the last linked heading
    // scrolled past, but only while still inside that heading's section.
    const offset = window.scrollY + 180;
    let active: string | null = null;
    let activeTop = -Infinity;
    for (const link of this.bookLinks) {
      const el = link.fragment ? document.getElementById(link.fragment) : null;
      if (!el) continue;
      const section = el.closest('section') ?? el;
      const rect = section.getBoundingClientRect();
      const top = rect.top + window.scrollY;
      const bottom = rect.bottom + window.scrollY;
      if (offset >= top && offset < bottom && top > activeTop) {
        active = link.fragment!;
        activeTop = top;
      }
    }
    this.activeFragment.set(active);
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
