import { inject, Injector } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
export const cmsRoleGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const injector = inject(Injector);
  try {
    const { AuthService } = await import('../services/auth.service');
    const auth = injector.get(AuthService);
    await auth.initialize();
    return auth.role() === 'admin' || auth.role() === 'editor' || auth.role() === 'reviewer'
      ? true
      : router.createUrlTree(['/account'], { queryParams: { returnUrl: '/admin' } });
  } catch {
    return router.createUrlTree(['/account'], { queryParams: { returnUrl: '/admin' } });
  }
};
