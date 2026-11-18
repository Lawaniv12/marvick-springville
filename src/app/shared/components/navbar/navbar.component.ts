import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { IsActiveMatchOptions, NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

interface NavigationItem {
  label: string;
  route: string;
  fragment?: string;
  emphasis?: boolean;
}

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.scss'],
})
export class NavbarComponent {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  scrolled = signal(false);
  menuOpen = signal(false);
  activeBrand = signal<'maryann' | 'victor' | null>(null);
  readonly fragmentMatch: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'exact',
  };
  readonly routeMatch: IsActiveMatchOptions = {
    paths: 'subset',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };

  constructor() {
    this.updateBrand(this.router.url);
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(event => {
        this.updateBrand(event.urlAfterRedirects);
        this.menuOpen.set(false);
      });
  }

  get links(): NavigationItem[] {
    const brand = this.activeBrand();
    if (brand === 'maryann') {
      return [
        { label: 'Dr. Maryann', route: '/dr-maryann', emphasis: true },
        { label: 'About', route: '/dr-maryann', fragment: 'about' },
        { label: 'Books', route: '/dr-maryann', fragment: 'books' },
        { label: 'Articles', route: '/dr-maryann', fragment: 'articles' },
        { label: 'Resources', route: '/dr-maryann', fragment: 'resources' },
        { label: 'Consultations', route: '/dr-maryann', fragment: 'consultations' },
        { label: 'Victor', route: '/victor' },
        { label: 'Account', route: '/account' },
        { label: 'Library', route: '/library' },
      ];
    }
    if (brand === 'victor') {
      return [
        { label: 'Victor', route: '/victor', emphasis: true },
        { label: 'About', route: '/victor', fragment: 'about' },
        { label: 'Books', route: '/victor', fragment: 'books' },
        { label: 'Articles', route: '/victor', fragment: 'articles' },
        { label: 'Music', route: '/victor', fragment: 'music' },
        { label: 'Resources', route: '/victor', fragment: 'resources' },
        { label: 'Dr. Maryann', route: '/dr-maryann' },
        { label: 'Account', route: '/account' },
        { label: 'Library', route: '/library' },
      ];
    }
    return [
      { label: 'Dr. Maryann', route: '/dr-maryann' },
      { label: 'Victor', route: '/victor' },
      { label: 'Account', route: '/account' },
      { label: 'Library', route: '/library' },
    ];
  }

  @HostListener('window:scroll')
  onScroll() {
    this.scrolled.set(window.scrollY > 40);
  }

  toggleMenu() {
    this.menuOpen.update(value => !value);
  }

  closeMenu() {
    this.menuOpen.set(false);
  }

  private updateBrand(url: string) {
    if (url.startsWith('/dr-maryann')) this.activeBrand.set('maryann');
    else if (url.startsWith('/victor') || url.startsWith('/music')) this.activeBrand.set('victor');
    else this.activeBrand.set(null);
  }
}
