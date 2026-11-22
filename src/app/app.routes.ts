import { Routes } from '@angular/router';
import { cmsRoleGuard } from './core/guards/cms-role.guard';

const healthHub = () => import('./features/health-hub/health-hub.component').then(m => m.HealthHubComponent);

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/gateway/gateway.component').then(m => m.GatewayComponent),
    title: 'MarvicSpringville | Health Guidance for Your Next Step',
  },
  { path: 'guidance', loadComponent: healthHub, data: { hub: 'guidance' }, title: 'Health Guidance | MarvicSpringville' },
  { path: 'action-plans/:slug', loadComponent: healthHub, data: { hub: 'plan-detail' }, title: 'Action Plan | MarvicSpringville' },
  { path: 'action-plans', loadComponent: healthHub, data: { hub: 'action-plans' }, title: 'Action Plans | MarvicSpringville' },
  { path: 'learn', loadComponent: healthHub, data: { hub: 'learn' }, title: 'Learn | MarvicSpringville' },
  { path: 'learn/:slug', loadComponent: healthHub, data: { hub: 'learn' }, title: 'Health Article | MarvicSpringville' },
  { path: 'stories', loadComponent: healthHub, data: { hub: 'stories' }, title: 'Health Stories | MarvicSpringville' },
  { path: 'stories/:slug', loadComponent: healthHub, data: { hub: 'stories' }, title: 'Health Story | MarvicSpringville' },
  { path: 'resources', loadComponent: healthHub, data: { hub: 'resources' }, title: 'Health Resources | MarvicSpringville' },
  { path: 'orders/verify', loadComponent: () => import('./features/orders/order-verification.component').then(m => m.OrderVerificationComponent), title: 'Verify book order | MarvicSpringville' },
  { path: 'admin', canActivate: [cmsRoleGuard], loadComponent: () => import('./features/admin/cms-admin.component').then(m => m.CmsAdminComponent), title: 'Publishing workspace | MarvicSpringville' },
  { path: 'book/:slug', loadComponent: healthHub, data: { hub: 'book' }, title: 'Book | MarvicSpringville' },
  { path: 'resources/:slug', loadComponent: healthHub, data: { hub: 'resources' }, title: 'Resource | MarvicSpringville' },
  { path: 'about/editorial-standards', redirectTo: 'about', pathMatch: 'full' },
  { path: 'about', loadComponent: healthHub, data: { hub: 'about' }, title: 'About | MarvicSpringville' },
  { path: 'contact', loadComponent: healthHub, data: { hub: 'contact' }, title: 'Contact | MarvicSpringville' },
  { path: 'privacy', loadComponent: healthHub, data: { hub: 'privacy' }, title: 'Privacy | MarvicSpringville' },
  { path: 'medical-disclaimer', loadComponent: healthHub, data: { hub: 'disclaimer' }, title: 'Medical Disclaimer | MarvicSpringville' },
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
