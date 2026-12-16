import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot, UrlTree, provideRouter,
} from '@angular/router';
import { firstValueFrom, isObservable, of } from 'rxjs';
import { Role } from '../models/auth';
import { AuthStore } from '../services/auth-store';
import { authGuard, guestGuard, roleGuard } from './auth.guards';

function setup(role: Role | null): Router {
  const fakeStore = {
    ready$: of(true),
    isLoggedIn: () => role !== null,
    user: () => (role ? { id: 1, name: 'T', phone: '+919876543210', role } : null),
  };
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthStore, useValue: fakeStore }],
  });
  return TestBed.inject(Router);
}

async function run(guard: CanActivateFn, url = '/account') {
  const result = TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
  );
  return isObservable(result) ? firstValueFrom(result) : result;
}

describe('route guards', () => {
  it('authGuard lets a logged-in user through', async () => {
    setup('CITIZEN');
    expect(await run(authGuard)).toBe(true);
  });

  it('authGuard sends a visitor to /login and remembers the page', async () => {
    const router = setup(null);
    const url = router.serializeUrl((await run(authGuard, '/account')) as UrlTree);
    expect(url).toContain('/login');
    expect(url).toContain('returnUrl=');
  });

  it('guestGuard lets a visitor see the login page', async () => {
    setup(null);
    expect(await run(guestGuard, '/login')).toBe(true);
  });

  it('guestGuard sends a logged-in user home', async () => {
    const router = setup('CITIZEN');
    const url = router.serializeUrl((await run(guestGuard, '/login')) as UrlTree);
    expect(url).toBe('/');
  });

  it('roleGuard lets the right role in', async () => {
    setup('ADMIN');
    expect(await run(roleGuard('ADMIN'), '/admin')).toBe(true);
  });

  it('roleGuard sends the wrong role to /forbidden', async () => {
    const router = setup('CITIZEN');
    const url = router.serializeUrl((await run(roleGuard('ADMIN'), '/admin')) as UrlTree);
    expect(url).toBe('/forbidden');
  });

  it('roleGuard sends a visitor to /login', async () => {
    const router = setup(null);
    const url = router.serializeUrl((await run(roleGuard('ADMIN'), '/admin')) as UrlTree);
    expect(url).toContain('/login');
  });
});