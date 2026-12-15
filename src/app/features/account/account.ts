import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, forkJoin } from 'rxjs';
import { PublicUser } from '../../core/models/auth';
import { AuthApi } from '../../core/services/auth-api';
import { apiErrorMessage } from '../../core/utils/api-error';

@Component({
  selector: 'app-account',
  templateUrl: './account.html',
  styleUrl: './account.scss',
})
export class Account {
  private api = inject(AuthApi);
  private destroyRef = inject(DestroyRef);

  profile = signal<PublicUser | null>(null);
  loading = signal(false);
  error = signal('');
  note = signal('');

  constructor() {
    this.load();
  }

  /**
   * load user
   *
   * @memberof Account
   */
  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api
      .me()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (res) => this.profile.set(res.user),
        error: (err: unknown) => this.error.set(apiErrorMessage(err)),
      });
  }

  /**
   * Developer test button: delete it after SH-47
   *
   * @memberof Account
   */
  fireThree(): void {
    this.note.set('');
    forkJoin([this.api.me(), this.api.me(), this.api.me()])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.note.set('All 3 finished. The Network tab should show only ONE /auth/refresh call.'),
        error: (err: unknown) => this.note.set(apiErrorMessage(err)),
      });
  }
}