import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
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
  private timer?: ReturnType<typeof setInterval>;

  // Same rules as the backend, so users get instant feedback
  phoneForm = this.fb.nonNullable.group({
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
  });
  otpForm = this.fb.nonNullable.group({
    otp: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  constructor() {
    this.destroyRef.onDestroy(() => clearInterval(this.timer));
  }

  async sendOtp(): Promise<void> {
    if (this.cooldown() > 0 || this.loading()) return;
    if (this.phoneForm.invalid) {
      this.phoneForm.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.api.requestOtp(this.phoneForm.controls.phone.value));
      this.otpForm.reset();
      this.step.set('otp');
      this.startCooldown();
    } catch (err) {
      this.error.set(apiErrorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }

  async verify(): Promise<void> {
    if (this.loading()) return;
    if (this.otpForm.invalid) {
      this.otpForm.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    try {
      await this.auth.login(
        this.phoneForm.controls.phone.value,
        this.otpForm.controls.otp.value,
      );
      await this.router.navigateByUrl('/');
    } catch (err) {
      this.error.set(apiErrorMessage(err));
      this.otpForm.reset();
    } finally {
      this.loading.set(false);
    }
  }

  changeNumber(): void {
    this.step.set('phone');
    this.error.set('');
  }

  private startCooldown(): void {
    clearInterval(this.timer);
    this.cooldown.set(RESEND_SECONDS);
    this.timer = setInterval(() => {
      this.cooldown.update((s) => s - 1);
      if (this.cooldown() <= 0) clearInterval(this.timer);
    }, 1000);
  }
}