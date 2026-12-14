import { Injectable } from '@angular/core';

const KEY = 'sahayhub.refreshToken';

// Storage can fail (private mode, blocked storage), so every call is wrapped.
@Injectable({ providedIn: 'root' })
export class TokenStorage {
  get(): string | null {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  }

  set(token: string): void {
    try {
      localStorage.setItem(KEY, token);
    } catch {
      /* storage unavailable: the session just won't survive a reload */
    }
  }

  clear(): void {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nothing to clear */
    }
  }
}