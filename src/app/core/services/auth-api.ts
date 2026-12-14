import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  MeResponse,
  RequestOtpResponse,
  Session,
  VerifyOtpResponse,
} from '../models/auth';

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/api/v1`;

  requestOtp(phone: string): Observable<RequestOtpResponse> {
    return this.http.post<RequestOtpResponse>(`${this.base}/auth/request-otp`, { phone });
  }

  verifyOtp(phone: string, otp: string): Observable<VerifyOtpResponse> {
    return this.http.post<VerifyOtpResponse>(`${this.base}/auth/verify-otp`, { phone, otp });
  }

  refresh(refreshToken: string): Observable<Session> {
    return this.http.post<Session>(`${this.base}/auth/refresh`, { refreshToken });
  }

  logout(refreshToken: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.base}/auth/logout`, { refreshToken });
  }

  // Tomorrow an interceptor adds this header automatically. Today we pass it by hand.
  me(accessToken: string): Observable<MeResponse> {
    return this.http.get<MeResponse>(`${this.base}/users/me`, {
      headers: new HttpHeaders({ Authorization: `Bearer ${accessToken}` }),
    });
  }
}