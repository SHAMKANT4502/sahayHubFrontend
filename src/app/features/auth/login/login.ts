import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, finalize, map, take, timer } from 'rxjs';
import { AuthApi } from '../../../core/services/auth-api';
import { AuthStore } from '../../../core/services/auth-store';
import { apiErrorMessage } from '../../../core/utils/api-error';


import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
const RESEND_SECONDS = 60; // same as the backend cooldown

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,   
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  /** form builder */
  private fb = inject(FormBuilder);
  /** Auth API */
  private api = inject(AuthApi);
  /** Auth Store */
  private auth = inject(AuthStore);
  /** Router */
  private router = inject(Router);
  /** destroy Referance  */
  private destroyRef = inject(DestroyRef);
  /** activated route */
  private route = inject(ActivatedRoute);

  step = signal<'phone' | 'otp'>('phone');
  loading = signal(false);
  error = signal('');
  cooldown = signal(0);
  private cooldownSub?: Subscription;

  // Same rules as the backend, so users get instant feedback
  phoneForm = this.fb.nonNullable.group({
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
  });
  otpForm = this.fb.nonNullable.group({
    otp: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  /**
   * send Otp
   *
   * @return {*}  {void}
   * @memberof Login
   */
  sendOtp(): void {
    if (this.cooldown() > 0 || this.loading()) return;
    if (this.phoneForm.invalid) {
      this.phoneForm.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const phoneNumber = this.phoneForm.controls.phone.value;
    this.api
      .requestOtp(phoneNumber)
      .pipe(
        takeUntilDestroyed(this.destroyRef), // cancel if the user leaves the page
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: () => {
          this.otpForm.reset();
          this.step.set('otp');
          this.startCooldown();
        },
        error: (err: unknown) => this.error.set(apiErrorMessage(err)),
      });
  }

  /**
   * verify OTP
   *
   * @return {*}  {void}
   * @memberof Login
   */
  verify(): void {
    if (this.loading()) return;
    if (this.otpForm.invalid) {
      this.otpForm.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const phoneNumber = this.phoneForm.controls.phone.value;
    const otp = this.otpForm.controls.otp.value;

    this.auth
      .login(phoneNumber, otp)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: () => {
          this.router.navigateByUrl(this.safeReturnUrl());
        },
        error: (err: unknown) => {
          this.error.set(apiErrorMessage(err));
          this.otpForm.reset();
        },
      });
  }

  /**
   * change Number
   *
   * @memberof Login
   */
  changeNumber(): void {
    this.step.set('phone');
    this.error.set('');
  }

  /**
   * Only in-app paths like /account. Blocks values like //evil.com or /\evil.com.
   *
   * @private
   * @return {*}  {string}
   * @memberof Login
   */
  private safeReturnUrl(): string {
    const url = this.route.snapshot.queryParamMap.get('returnUrl');
    return url && /^\/(?![/\\])/.test(url) ? url : '/';
  }

  /**
   * start cooldown
   *
   * @private
   * @memberof Login
   */
  private startCooldown(): void {
    this.cooldownSub?.unsubscribe(); // restart cleanly if one is already running

    // timer(0, 1000): ticks 0, 1, 2 ... one per second. take() stops it after 61 ticks.
    this.cooldownSub = timer(0, 1000)
      .pipe(
        take(RESEND_SECONDS + 1),
        map((tick) => RESEND_SECONDS - tick), // 60, 59, ... 0
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((left) => this.cooldown.set(left));
  }
}