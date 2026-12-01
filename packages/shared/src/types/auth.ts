import type { SupportedLocale } from './common.js';
import type { SystemRole } from './roles.js';

export interface AuthUser {
  id: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  address: string | null;
  profileImageUrl: string | null;
  preferredLocale: SupportedLocale;
  systemRole: SystemRole;
  isActive: boolean;
  emailVerified: boolean;
  phoneVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
}

export interface AuthResult {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface AuthSessionInfo {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent?: boolean;
}
