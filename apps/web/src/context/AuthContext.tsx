'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AuthResult, AuthTokens, AuthUser, SupportedLocale } from '@equb-edir/shared';
import { fetchCurrentUser, logoutUser, refreshAuthTokens } from '@/lib/api-client';

const STORAGE_KEY = 'equb_edir_auth_tokens';

interface AuthContextValue {
  user: AuthUser | null;
  tokens: AuthTokens | null;
  locale: SupportedLocale;
  isLoading: boolean;
  setLocale: (locale: SupportedLocale) => void;
  setAuthSession: (result: AuthResult) => void;
  updateUserState: (user: AuthUser) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [tokens, setTokens] = useState<AuthTokens | null>(null);
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const [isLoading, setIsLoading] = useState(true);

  const clearSession = useCallback(() => {
    setUser(null);
    setTokens(null);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const setAuthSession = useCallback((result: AuthResult) => {
    setUser(result.user);
    setTokens(result.tokens);
    setLocale(result.user.preferredLocale);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(result.tokens));
    }
  }, []);

  const updateUserState = useCallback((updatedUser: AuthUser) => {
    setUser(updatedUser);
    setLocale(updatedUser.preferredLocale);
  }, []);

  const logout = useCallback(async () => {
    if (tokens?.refreshToken) {
      try {
        await logoutUser(tokens.refreshToken);
      } catch {
        // Ignore network errors during logout
      }
    }
    clearSession();
  }, [clearSession, tokens?.refreshToken]);

  useEffect(() => {
    async function hydrate() {
      if (typeof window === 'undefined') {
        setIsLoading(false);
        return;
      }

      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        setIsLoading(false);
        return;
      }

      try {
        const stored = JSON.parse(raw) as AuthTokens;
        setTokens(stored);
        try {
          const me = await fetchCurrentUser(stored.accessToken);
          setUser(me);
          setLocale(me.preferredLocale);
        } catch {
          const refreshed = await refreshAuthTokens(stored.refreshToken);
          setTokens(refreshed.tokens);
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(refreshed.tokens));
          const me = await fetchCurrentUser(refreshed.tokens.accessToken);
          setUser(me);
          setLocale(me.preferredLocale);
        }
      } catch {
        clearSession();
      } finally {
        setIsLoading(false);
      }
    }

    void hydrate();
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        tokens,
        locale,
        isLoading,
        setLocale,
        setAuthSession,
        updateUserState,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
