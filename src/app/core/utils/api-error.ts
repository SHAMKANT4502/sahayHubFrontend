import { HttpErrorResponse } from '@angular/common/http';
import { ApiErrorBody } from '../models/auth';

export function apiErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Cannot reach the server. Please check your connection.';
    }
    const body = err.error as Partial<ApiErrorBody> | null;
    const firstDetail = body?.error?.details?.[0]?.message;
    if (firstDetail) return firstDetail;

    if (body?.error?.message) {
      return body.error.message;
    }
  }
  return 'Something went wrong. Please try again.';
}