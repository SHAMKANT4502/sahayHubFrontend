import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, defer, firstValueFrom, map, of } from 'rxjs';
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
  // true once the startup session check has finished (guards will need this tomorrow)
  readonly initialized = this._initialized.asReadonly();

  async login(phone: string, otp: string): Promise<VerifyOtpResponse> {
    const res = await firstValueFrom(this.api.verifyOtp(phone, otp));
    this._accessToken.set(res.accessToken);
    this.storage.set(res.refreshToken);
    this._user.set(res.user);
    return res;
  }

  // Runs once at app start: turn a saved refresh token back into a logged-in user
  async restoreSession(): Promise<void> {
    try {
      const saved = this.storage.get();
      if (!saved) return;

      const session = await firstValueFrom(this.api.refresh(saved));
      this.storage.set(session.refreshToken); // tokens rotate, so always save the new one
      this._accessToken.set(session.accessToken);

      const me = await firstValueFrom(this.api.me(session.accessToken));
      this._user.set(me.user);
    } catch (err) {
      // Only a 401 means the saved session is really dead.
      // Network errors keep the token, so one offline moment doesn't log the user out.
      if (err instanceof HttpErrorResponse && err.status === 401) {
        this.clearLocal();
      }
    } finally {
      this._initialized.set(true);
    }
  }

  // async logout(): Promise<void> {
  //   const saved = this.storage.get();
  //   this.clearLocal();
  //   if (saved) {
  //     try {
  //       await firstValueFrom(this.api.logout(saved));
  //     } catch {
  //       /* already logged out locally. The server token expires on its own. */
  //     }
  //   }
  // }

  logout(): Observable<void> {
    // defer: nothing happens until someone subscribes
    return defer((): Observable<void> => {
      const saved = this.storage.get();
      this.clearLocal(); // log out locally first, at once

      if (!saved) return of(undefined);

      return this.api.logout(saved).pipe(
        map((): void => undefined),
        // if the server call fails, the user is still logged out locally
        catchError(() => of(undefined)),
      );
    });
  }

  private clearLocal(): void {
    this._user.set(null);
    this._accessToken.set(null);
    this.storage.clear();
  }
}