import { Component, HostListener, signal } from '@angular/core';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive } from '@angular/router';

interface NavigationItem {
  label: string;
  route: string;
  emphasis?: boolean;
  fragment?: string;
}

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.scss'],
})
export class NavbarComponent {
  readonly scrolled = signal(false);
  readonly menuOpen = signal(false);
  readonly routeMatch: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };
  readonly links: NavigationItem[] = [
    { label: 'Inside the Book', route: '/', fragment: 'chapters-title' },
    { label: 'Meet the Author', route: '/', fragment: 'author-title' },
    { label: 'Get Your Copy', route: '/', fragment: 'book', emphasis: true },
  ];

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
}
