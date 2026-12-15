import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SprayData } from '../services/spray-data';

export const authGuard: CanActivateFn = () => {
  const sprayService = inject(SprayData);
  const router = inject(Router);

  if (!sprayService.isLoggedIn()) {
    sprayService.loginPromptReason.set('Please sign in to access this page.');
    return router.createUrlTree(['/login']);
  }

  return true;
};

export const growerGuard: CanActivateFn = () => {
  const sprayService = inject(SprayData);
  const router = inject(Router);

  if (!sprayService.isLoggedIn()) {
    sprayService.loginPromptReason.set('Grower sign-in is required to access this page.');
    return router.createUrlTree(['/login']);
  }

  if (sprayService.currentUserRole() !== 'GROWER') {
    return router.createUrlTree(['/']);
  }

  return true;
};

export const roleGuard = (...roles: string[]): CanActivateFn => () => {
  const sprayService = inject(SprayData);
  const router = inject(Router);

  if (!sprayService.isLoggedIn()) {
    sprayService.loginPromptReason.set('Please sign in to access this page.');
    return router.createUrlTree(['/login']);
  }

  return roles.includes(sprayService.currentUserRole())
    ? true
    : router.createUrlTree(['/']);
};
