import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { provideHttpClient } from '@angular/common/http';
import { inject, provideAppInitializer } from '@angular/core';
import { AuthStore } from './core/services/auth-store';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(),
    provideAppInitializer(() => {
      // Not returned on purpose: a slow server must not block the app from starting.
      // Without .subscribe() nothing would run, because Observables are lazy.
      inject(AuthStore).restoreSession().subscribe();
    }),
  ]
};
