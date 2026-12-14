import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription, finalize, map, take, timer } from 'rxjs';
import { AuthApi } from '../../../core/services/auth-api';
import { AuthStore } from '../../../core/services/auth-store';
import { apiErrorMessage } from '../../../core/utils/api-error';

const RESEND_SECONDS = 60; // same as the backend cooldown

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private fb = inject(FormBuilder);
  private api = inject(AuthApi);
  private auth = inject(AuthStore);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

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

  sendOtp(): void {
    if (this.cooldown() > 0 || this.loading()) return;
    if (this.phoneForm.invalid) {
      this.phoneForm.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');

    this.api
      .requestOtp(this.phoneForm.controls.phone.value)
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

  verify(): void {
    if (this.loading()) return;
    if (this.otpForm.invalid) {
      this.otpForm.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');

    this.auth
      .login(this.phoneForm.controls.phone.value, this.otpForm.controls.otp.value)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: () => {
          this.router.navigateByUrl('/');
        },
        error: (err: unknown) => {
          this.error.set(apiErrorMessage(err));
          this.otpForm.reset();
        },
      });
  }

  changeNumber(): void {
    this.step.set('phone');
    this.error.set('');
  }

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