import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/gateway/gateway.component').then(m => m.GatewayComponent),
    title: 'MarvicSpringville | Choose Your Journey',
  },
  {
    path: 'dr-maryann',
    loadComponent: () => import('./features/brands/brand-home/brand-home.component').then(m => m.BrandHomeComponent),
    data: { brand: 'maryann' },
    title: 'Dr. Maryann Lawani | Health & Wellness',
  },
  {
    path: 'victor',
    loadComponent: () => import('./features/brands/brand-home/brand-home.component').then(m => m.BrandHomeComponent),
    data: { brand: 'victor' },
    title: 'Victor Lawani | Personal Growth & Music',
  },
  {
    path: ':brand/articles/:slug',
    loadComponent: () => import('./features/articles/article-detail.component').then(m => m.ArticleDetailComponent),
    title: 'Article | MarvicSpringville',
  },
  {
    path: 'account',
    loadComponent: () => import('./features/auth/auth.component').then(m => m.AuthComponent),
    title: 'Account | MarvicSpringville',
  },
  {
    path: 'library',
    loadComponent: () => import('./features/client-dashboard/client-dashboard.component').then(m => m.ClientDashboardComponent),
    title: 'Library | MarvicSpringville',
  },

  { path: 'login', redirectTo: 'account', pathMatch: 'full' },
  { path: 'dashboard', redirectTo: 'library', pathMatch: 'full' },
  { path: 'portfolio', redirectTo: '', pathMatch: 'full' },
  { path: 'get-started', redirectTo: '', pathMatch: 'full' },
  { path: 'get-started/:package', redirectTo: '', pathMatch: 'full' },
  { path: 'music', redirectTo: 'victor#music', pathMatch: 'full' },
  { path: 'music/store', redirectTo: 'victor#music', pathMatch: 'full' },
  { path: 'music/gifts', redirectTo: 'victor#resources', pathMatch: 'full' },
  { path: 'crm', redirectTo: '', pathMatch: 'full' },
  { path: '**', redirectTo: '' },
];
