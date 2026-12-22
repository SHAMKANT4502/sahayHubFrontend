import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import {
  BehaviorSubject, Observable, catchError, defer, filter, finalize, map, of,
  shareReplay, switchMap, take, tap, throwError, timeout,
} from 'rxjs';
import { PublicUser, Session, VerifyOtpResponse } from '../models/auth';
import { AuthApi } from './auth-api';
import { TokenStorage } from './token-storage';

const NO_REFRESH_TOKEN = 'NO_REFRESH_TOKEN';

// A 401 from the refresh call (or no saved token) means the session is really over.
// Network errors are different: keep the token and let the user try again.
export function isSessionDeadError(err: unknown): boolean {
  if (err instanceof HttpErrorResponse) return err.status === 401;
  return err instanceof Error && err.message === NO_REFRESH_TOKEN;
}

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private api = inject(AuthApi);
  private storage = inject(TokenStorage);

  private _user = signal<PublicUser | null>(null);
  private _accessToken = signal<string | null>(null);
  private _initialized = signal(false);
  private ready = new BehaviorSubject<boolean>(false);
  private refreshInFlight$: Observable<Session> | null = null;

  readonly user = this._user.asReadonly();
  readonly accessToken = this._accessToken.asReadonly();
  readonly isLoggedIn = computed(() => this._user() !== null);
  readonly initialized = this._initialized.asReadonly();
  // Emits once, when the startup session check has finished. Guards wait for this.
  readonly ready$: Observable<boolean> = this.ready.pipe(filter((r) => r), take(1));

  /**
   * login user function
   *
   * @param {string} phone
   * @param {string} otp
   * @return {*}  {Observable<VerifyOtpResponse>}
   * @memberof AuthStore
   */
  login(phone: string, otp: string): Observable<VerifyOtpResponse> {
    return this.api.verifyOtp(phone, otp).pipe(
      tap((res) => {
        this._accessToken.set(res.accessToken);
        this.storage.set(res.refreshToken);
        this._user.set(res.user);
      }),
    );
  }

  /**
   *Single-flight: everyone who asks while a refresh is running shares the same call.
   *
   * @return {*}  {Observable<Session>}
   * @memberof AuthStore
   */
  refreshSession(): Observable<Session> {
    if (!this.refreshInFlight$) {
      this.refreshInFlight$ = defer(() => {
        const saved = this.storage.get();
        return saved
          ? this.api.refresh(saved)
          : throwError(() => new Error(NO_REFRESH_TOKEN));
      }).pipe(
        tap((session) => {
          this.storage.set(session.refreshToken); // tokens rotate: always keep the newest
          this._accessToken.set(session.accessToken);
        }),
        finalize(() => {
          this.refreshInFlight$ = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }
    return this.refreshInFlight$;
  }

  /**
   *Runs once at app start: turn a saved refresh token back into a logged-in user
   *
   * @return {*}  {Observable<void>}
   * @memberof AuthStore
   */
  restoreSession(): Observable<void> {
    return defer((): Observable<void> => {
      if (!this.storage.get()) return of(undefined);

      return this.refreshSession().pipe(
        switchMap(() => this.api.me()),
        tap((me) => this._user.set(me.user)),
        map((): void => undefined),
        timeout(10000), // a hung server must not block the app forever
        catchError((err: unknown) => {
          if (isSessionDeadError(err)) this.clearLocal();
          return of(undefined);
        }),
      );
    }).pipe(
      finalize(() => {
        this._initialized.set(true);
        this.ready.next(true);
      }),
    );
  }

  /**
   * Used by the interceptor when the server says the session is over
   *
   * @memberof AuthStore
   */
  expireSession(): void {
    this.clearLocal();
  }

  /**
   * logout user 
   *
   * @return {*}  {Observable<void>}
   * @memberof AuthStore
   */
  logout(): Observable<void> {
    return defer((): Observable<void> => {
      const saved = this.storage.get();
      this.clearLocal();
      if (!saved) return of(undefined);

      return this.api.logout(saved).pipe(
        map((): void => undefined),
        catchError(() => of(undefined)),
      );
    });
  }

  /**
   * needs profile
   *
   * @memberof AuthStore
   */
  readonly needsProfile = computed(() => {
    const user = this._user();
    return user !== null && !user.profileComplete;
  });

  /**
   * update profile
   *
   * @param {string} name
   * @return {*}  {Observable<PublicUser>}
   * @memberof AuthStore
   */
  updateProfile(name: string): Observable<PublicUser> {
    return this.api.updateProfile(name).pipe(
      tap((res) => this._user.set(res.user)),
      map((res) => res.user),
    );
  }

  /**
   * clear local storage.
   *
   * @private
   * @memberof AuthStore
   */
  private clearLocal(): void {
    this._user.set(null);
    this._accessToken.set(null);
    this.storage.clear();
  }
}