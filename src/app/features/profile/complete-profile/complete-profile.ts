import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthStore } from '../../../core/services/auth-store';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { safeReturnUrl } from '../../../core/utils/safe-return-url';

// Same rule as the backend: letters in any language, spaces, dots, hyphens, apostrophes
const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u;

@Component({
  selector: 'app-complete-profile',
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './complete-profile.html',
  styleUrl: './complete-profile.scss',
})
export class CompleteProfile {
  private fb = inject(FormBuilder);
  private auth = inject(AuthStore);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);

  // A user who already has a name sees this page as "edit"
  readonly isEdit = this.auth.user()?.profileComplete ?? false;

  loading = signal(false);
  error = signal('');

  form = this.fb.nonNullable.group({
    name: [
      this.isEdit ? (this.auth.user()?.name ?? '') : '',
      [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(60),
        Validators.pattern(NAME_PATTERN),
      ],
    ],
  });

  /**
   * save
   *
   * @return {*}  {void}
   * @memberof CompleteProfile
   */
  save(): void {
    if (this.loading()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');

    this.auth
      .updateProfile(this.form.controls.name.value)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: () => {
          this.router.navigateByUrl(
            safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl')),
          );
        },
        error: (err: unknown) => this.error.set(apiErrorMessage(err)),
      });
  }
}