import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards/auth.guards';
import { MainLayout } from './layouts/main-layout/main-layout';
import { profileCompleteGuard } from '../app/core/guards/auth.guards';

export const routes: Routes = [
  {
    path: '',
    component: MainLayout,
    children: [
      {
        path: '',
        loadComponent: () => import('./features/home/home').then((m) => m.Home),
      },
      {
        path: 'login',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
      },
      {
        path: 'account',
        canActivate: [authGuard],
        loadComponent: () => import('./features/account/account').then((m) => m.Account),
      },
      {
        path: 'admin',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./features/admin/admin').then((m) => m.Admin),
      },
      {
        path: 'forbidden',
        loadComponent: () => import('./features/forbidden/forbidden').then((m) => m.Forbidden),
      },
      {
        path: 'complete-profile',
        canActivate: [authGuard, profileCompleteGuard],
        loadComponent: () =>
          import('./features/profile/complete-profile/complete-profile').then((m) => m.CompleteProfile),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];