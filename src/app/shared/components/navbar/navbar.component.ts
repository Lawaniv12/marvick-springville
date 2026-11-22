import { Component, HostListener, signal } from '@angular/core';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive } from '@angular/router';

interface NavigationItem {
  label: string;
  route: string;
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
  readonly scrolled = signal(false);
  readonly menuOpen = signal(false);
  readonly routeMatch: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };
  readonly links: NavigationItem[] = [
    { label: 'Guidance', route: '/guidance' },
    { label: 'Action Plans', route: '/action-plans' },
    { label: 'Learn', route: '/learn' },
    { label: 'Stories', route: '/stories' },
    { label: 'Resources', route: '/resources' },
    { label: 'About', route: '/about' },
    { label: 'Find My Next Step', route: '/guidance', emphasis: true },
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
