export type Role = 'CITIZEN' | 'NGO' | 'VOLUNTEER' | 'ADMIN';

export interface PublicUser {
  id: number;
  name: string;
  phone: string;
  role: Role;
}

export interface RequestOtpResponse {
  message: string;
  expiresInSeconds: number;
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInSeconds: number;
}

export interface VerifyOtpResponse extends Session {
  isNewUser: boolean;
  user: PublicUser;
}

export interface MeResponse {
  user: PublicUser;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: { field: string; message: string }[];
  };
}

export interface PublicUser {
  id: number;
  name: string;
  phone: string;
  role: Role;
  profileComplete: boolean;
}