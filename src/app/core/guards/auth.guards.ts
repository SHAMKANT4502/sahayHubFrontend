import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { Role } from '../models/auth';
import { AuthStore } from '../services/auth-store';

// Logged-in users only. Waits for the startup session check, so a reload never flashes /login.
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  return auth.ready$.pipe(
    map(() =>
      auth.isLoggedIn()
        ? true
        : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } }),
    ),
  );
};

// Logged-in users without a real name go to the profile screen first
export const profileCompleteGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  return auth.ready$.pipe(
    map(() =>
      auth.needsProfile()
        ? router.createUrlTree(['/complete-profile'], { queryParams: { returnUrl: state.url } })
        : true,
    ),
  );
};

// Visitors only (the login page). Logged-in users go home.
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  return auth.ready$.pipe(map(() => (auth.isLoggedIn() ? router.createUrlTree(['/']) : true)));
};

// Usage: roleGuard('ADMIN') or roleGuard('NGO', 'ADMIN')
export const roleGuard =
  (...roles: Role[]): CanActivateFn =>
  (_route, state) => {
    const auth = inject(AuthStore);
    const router = inject(Router);
    return auth.ready$.pipe(
      map(() => {
        const user = auth.user();
        if (!user) {
          return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
        }
        return roles.includes(user.role) ? true : router.createUrlTree(['/forbidden']);
      }),
    );
  };