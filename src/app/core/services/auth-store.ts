import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, defer, finalize, map, of, switchMap, tap } from 'rxjs';
import { PublicUser, VerifyOtpResponse } from '../models/auth';
import { AuthApi } from './auth-api';
import { TokenStorage } from './token-storage';

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private api = inject(AuthApi);
  private storage = inject(TokenStorage);

  private _user = signal<PublicUser | null>(null);
  private _accessToken = signal<string | null>(null);
  private _initialized = signal(false);

  readonly user = this._user.asReadonly();
  readonly accessToken = this._accessToken.asReadonly();
  readonly isLoggedIn = computed(() => this._user() !== null);
  // true once the startup session check has finished (guards will use this on Day 8)
  readonly initialized = this._initialized.asReadonly();

  login(phone: string, otp: string): Observable<VerifyOtpResponse> {
    return this.api.verifyOtp(phone, otp).pipe(
      // tap = do something on the way through, without changing the value
      tap((res) => {
        this._accessToken.set(res.accessToken);
        this.storage.set(res.refreshToken);
        this._user.set(res.user);
      }),
    );
  }

  // Runs once at app start: turn a saved refresh token back into a logged-in user
  restoreSession(): Observable<void> {
    return defer((): Observable<void> => {
      const saved = this.storage.get();
      if (!saved) return of(undefined);

      return this.api.refresh(saved).pipe(
        tap((session) => {
          this.storage.set(session.refreshToken); // tokens rotate, so always save the new one
          this._accessToken.set(session.accessToken);
        }),
        // switchMap = once the refresh is done, start the /me call
        switchMap((session) => this.api.me(session.accessToken)),
        tap((me) => this._user.set(me.user)),
        map((): void => undefined),
        catchError((err: unknown) => {
          // Only a 401 means the saved session is really dead.
          // A network error keeps the token, so one offline moment doesn't log the user out.
          if (err instanceof HttpErrorResponse && err.status === 401) {
            this.clearLocal();
          }
          return of(undefined);
        }),
      );
    }).pipe(
      // finalize runs on success, error or cancel, so the flag is always set
      finalize(() => this._initialized.set(true)),
    );
  }

  logout(): Observable<void> {
    return defer((): Observable<void> => {
      const saved = this.storage.get();
      this.clearLocal(); // log out locally first, at once

      if (!saved) return of(undefined);

      return this.api.logout(saved).pipe(
        map((): void => undefined),
        catchError(() => of(undefined)), // the user is logged out locally even if this fails
      );
    });
  }

  private clearLocal(): void {
    this._user.set(null);
    this._accessToken.set(null);
    this.storage.clear();
  }
}