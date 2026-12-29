import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { GatewayComponent } from './features/gateway/gateway.component';
import { sampleChapterVisible } from './core/config/book-content';

const healthHub = () => import('./features/health-hub/health-hub.component').then(m => m.HealthHubComponent);

export const routes: Routes = [
  {
    path: '',
    // The book sales page is where ad traffic lands, so it ships in the main bundle (no extra round trip
    // before the hero can render). Every other page stays lazy-loaded.
    component: GatewayComponent,
    title: 'Beyond The Diagnosis by Dr. Maryann Lawani | MarvicSpringville',
  },
  { path: 'guidance', loadComponent: healthHub, data: { hub: 'guidance' }, title: 'Health Guidance | MarvicSpringville' },
  { path: 'action-plans/:slug', loadComponent: healthHub, data: { hub: 'plan-detail' }, title: 'Action Plan | MarvicSpringville' },
  { path: 'action-plans', loadComponent: healthHub, data: { hub: 'action-plans' }, title: 'Action Plans | MarvicSpringville' },
  { path: 'learn', loadComponent: healthHub, data: { hub: 'learn' }, title: 'Learn | MarvicSpringville' },
  { path: 'learn/:slug', loadComponent: healthHub, data: { hub: 'learn' }, title: 'Health Article | MarvicSpringville' },
  { path: 'stories', loadComponent: healthHub, data: { hub: 'stories' }, title: 'Health Stories | MarvicSpringville' },
  { path: 'stories/:slug', loadComponent: healthHub, data: { hub: 'stories' }, title: 'Health Story | MarvicSpringville' },
  { path: 'resources', loadComponent: healthHub, data: { hub: 'resources' }, title: 'Health Resources | MarvicSpringville' },
  { path: 'book/beyond-the-diagnosis', loadComponent: healthHub, data: { hub: 'book' }, title: 'Beyond The Diagnosis | MarvicSpringville' },
  { path: 'about/editorial-standards', redirectTo: 'about', pathMatch: 'full' },
  { path: 'about', loadComponent: healthHub, data: { hub: 'about' }, title: 'About | MarvicSpringville' },
  { path: 'contact', loadComponent: healthHub, data: { hub: 'contact' }, title: 'Contact | MarvicSpringville' },
  {
    path: 'privacy',
    loadComponent: () => import('./features/privacy/privacy.component').then(m => m.PrivacyComponent),
    title: 'Privacy | MarvicSpringville',
  },
  // Tab titles stay neutral on purpose: they show in browser history and shared links.
  {
    path: 'redeem',
    loadComponent: () => import('./features/give-one/redeem.component').then(m => m.RedeemComponent),
    title: 'Redeem a code | MarvicSpringville',
  },
  {
    path: 'sponsor',
    loadComponent: () => import('./features/give-one/sponsor.component').then(m => m.SponsorComponent),
    title: 'Sponsor copies | MarvicSpringville',
  },
  {
    path: 'sample',
    // Hidden in production until Dr. Maryann approves the text (SAMPLE_CHAPTER_PUBLISHED).
    canMatch: [() => sampleChapterVisible() || inject(Router).createUrlTree(['/'])],
    loadComponent: () => import('./features/sample/sample-chapter.component').then(m => m.SampleChapterComponent),
    title: 'Free sample chapter | MarvicSpringville',
  },
  { path: 'medical-disclaimer', loadComponent: healthHub, data: { hub: 'disclaimer' }, title: 'Medical Disclaimer | MarvicSpringville' },
  {
    path: 'account',
    loadComponent: () => import('./features/auth/auth.component').then(m => m.AuthComponent),
    title: 'Sign In | MarvicSpringville',
  },
  {
    path: 'studio',
    loadComponent: () => import('./features/newsletter-studio/newsletter-studio.component').then(m => m.NewsletterStudioComponent),
    title: 'Newsletter Studio | MarvicSpringville',
  },
  {
    path: 'unsubscribe',
    loadComponent: () => import('./features/unsubscribe/unsubscribe.component').then(m => m.UnsubscribeComponent),
    title: 'Unsubscribe | MarvicSpringville',
  },
  {
    path: 'library',
    loadComponent: () => import('./features/client-dashboard/client-dashboard.component').then(m => m.ClientDashboardComponent),
    title: 'Library | MarvicSpringville',
  },
  { path: 'dr-maryann/articles/:slug', redirectTo: 'learn/:slug', pathMatch: 'full' },
  { path: 'victor/articles/:slug', redirectTo: 'learn/:slug', pathMatch: 'full' },
  { path: 'dr-maryann', redirectTo: 'guidance', pathMatch: 'full' },
  { path: 'victor', redirectTo: 'guidance', pathMatch: 'full' },
  { path: 'login', redirectTo: 'account', pathMatch: 'full' },
  { path: 'dashboard', redirectTo: 'library', pathMatch: 'full' },
  { path: 'portfolio', redirectTo: '', pathMatch: 'full' },
  { path: 'get-started', redirectTo: 'guidance', pathMatch: 'full' },
  { path: 'get-started/:package', redirectTo: 'guidance', pathMatch: 'full' },
  { path: 'music', redirectTo: 'stories', pathMatch: 'full' },
  { path: 'music/store', redirectTo: 'stories', pathMatch: 'full' },
  { path: 'music/gifts', redirectTo: 'resources', pathMatch: 'full' },
  { path: 'crm', redirectTo: 'about', pathMatch: 'full' },
  { path: '**', redirectTo: '', pathMatch: 'full' },
];
