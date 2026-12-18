import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthStore } from '../services/auth-store';
import { authInterceptor } from './auth.interceptor';

const API = `${environment.apiUrl}/api/v1`;
const expired = { error: { code: 'TOKEN_EXPIRED', message: 'Access token expired' } };
const status401 = { status: 401, statusText: 'Unauthorized' };
const newSession = { accessToken: 'A2', refreshToken: 'R2', tokenType: 'Bearer', expiresInSeconds: 900 };

describe('authInterceptor', () => {
  let http: HttpClient;
  let mock: HttpTestingController;
  let auth: AuthStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', children: [] }]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting()
      ],
    });
    http = TestBed.inject(HttpClient);
    mock = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthStore);
  });

  afterEach(() => {
    mock.verify();
    localStorage.clear();
  });

  function loginAs(access = 'A1', refresh = 'R1'): void {
    auth.login('9876543210', '123456').subscribe();
    mock.expectOne(`${API}/auth/verify-otp`).flush({
      accessToken: access,
      refreshToken: refresh,
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      isNewUser: false,
      user: { id: 1, name: 'T', phone: '+919876543210', role: 'CITIZEN' },
    });
  }

  it('adds the token to API requests', () => {
    loginAs('A1');
    http.get(`${API}/users/me`).subscribe();
    const req = mock.expectOne(`${API}/users/me`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer A1');
    req.flush({});
  });

  it('never sends the token to other websites', () => {
    loginAs('A1');
    http.get('https://example.com/data').subscribe();
    const req = mock.expectOne('https://example.com/data');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('does not add the token to auth endpoints', () => {
    loginAs('A1');
    http.post(`${API}/auth/request-otp`, { phone: '9876543210' }).subscribe();
    const req = mock.expectOne(`${API}/auth/request-otp`);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('refreshes once and retries when the access token expired', () => {
    loginAs('A1', 'R1');
    let result: unknown;
    http.get(`${API}/users/me`).subscribe((r) => (result = r));

    mock.expectOne(`${API}/users/me`).flush(expired, status401);

    const refresh = mock.expectOne(`${API}/auth/refresh`);
    expect(refresh.request.body).toEqual({ refreshToken: 'R1' });
    refresh.flush(newSession);

    const retry = mock.expectOne(`${API}/users/me`);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer A2');
    retry.flush({ user: { id: 1 } });

    expect(result).toEqual({ user: { id: 1 } });
  });

  it('sends only one refresh call when several requests expire together', () => {
    loginAs('A1', 'R1');
    let finished = 0;
    for (let i = 0; i < 3; i += 1) {
      http.get(`${API}/users/me`).subscribe(() => (finished += 1));
    }

    mock.match(`${API}/users/me`).forEach((r) => r.flush(expired, status401));

    const refreshes = mock.match(`${API}/auth/refresh`);
    expect(refreshes.length).toBe(1);
    refreshes[0].flush(newSession);

    const retries = mock.match(`${API}/users/me`);
    expect(retries.length).toBe(3);
    retries.forEach((r) => r.flush({ ok: true }));
    expect(finished).toBe(3);
  });

  it('ends the session when the refresh token is dead', () => {
    loginAs('A1', 'R1');
    let failed = false;
    http.get(`${API}/users/me`).subscribe({ error: () => (failed = true) });

    mock.expectOne(`${API}/users/me`).flush(expired, status401);
    mock
      .expectOne(`${API}/auth/refresh`)
      .flush({ error: { code: 'INVALID_REFRESH_TOKEN', message: 'x' } }, status401);

    expect(failed).toBe(true);
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('sahayhub.refreshToken')).toBeNull();
  });
});