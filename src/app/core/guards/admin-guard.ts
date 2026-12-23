import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CanActivateFn, Router } from '@angular/router';
import { UserService } from '../services/user.service';

export const adminGuard: CanActivateFn = () => {
  const userService = inject(UserService);
  const router = inject(Router);
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  if (!isBrowser) {
    return true;
  }

  const normalizedRole = String(userService.currentUserValue?.role ?? '').toUpperCase();
  if (normalizedRole === 'ADMIN' || normalizedRole === 'ROLE_ADMIN') {
    return true;
  }

  return router.createUrlTree(['/']);
};
