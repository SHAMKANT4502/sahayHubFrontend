import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiErrorBody } from '../models/auth';
import { AuthStore, isSessionDeadError } from '../services/auth-store';

const API_BASE = environment.apiUrl;
const AUTH_BASE = `${environment.apiUrl}/api/v1/auth/`;

// Our API only. A token must never be sent to another website.
const isApiCall = (req: HttpRequest<unknown>): boolean => req.url.startsWith(API_BASE);
const isAuthCall = (req: HttpRequest<unknown>): boolean => req.url.startsWith(AUTH_BASE);

const errorCode = (err: HttpErrorResponse): string | undefined =>
  (err.error as Partial<ApiErrorBody> | null)?.error?.code;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiCall(req) || isAuthCall(req)) return next(req);

  const auth = inject(AuthStore);
  const router = inject(Router);

  const withToken = (token: string | null) =>
    token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  const endSession = (): void => {
    auth.expireSession();
    const returnUrl = router.url.startsWith('/login') ? undefined : router.url;
    void router.navigate(['/login'], { queryParams: { returnUrl } });
  };

  const sentToken = auth.accessToken();

  return next(withToken(sentToken)).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || err.status !== 401) {
        return throwError(() => err);
      }

      if (errorCode(err) === 'TOKEN_EXPIRED') {
        // Another request may have refreshed while this one was in flight: just retry
        const current = auth.accessToken();
        if (current && current !== sentToken) return next(withToken(current));

        return auth.refreshSession().pipe(
          catchError((refreshErr: unknown) => {
            if (isSessionDeadError(refreshErr)) endSession();
            return throwError(() => refreshErr);
          }),
          // retried exactly once: a second failure goes back to the caller
          switchMap((session) => next(withToken(session.accessToken))),
        );
      }

      // Any other 401 while logged in (for example the account was disabled)
      if (auth.isLoggedIn()) endSession();
      return throwError(() => err);
    }),
  );
};