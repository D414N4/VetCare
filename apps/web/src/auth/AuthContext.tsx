import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Center, Loader, Stack } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import type { Rol, UtilizatorDto } from '@vetcare/shared';
import * as authApi from '../api/auth';
import { clearSession, saveSession, SESSION_EXPIRED_EVENT, TOKEN_KEY, USER_KEY } from './session';
import { ErrorState } from '../components/States';
import { restoreSession } from './restore-session';

export interface AuthValue {
  utilizator: UtilizatorDto | null;
  isAuthenticated: boolean;
  hasRole: (...roles: Rol[]) => boolean;
  login: (email: string, parola: string) => Promise<void>;
  logout: () => void;
  updateUser: (user: UtilizatorDto) => void;
}
export const AuthContext = createContext<AuthValue | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [utilizator, setUser] = useState<UtilizatorDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const client = useQueryClient();
  const logout = useCallback(() => {
    clearSession();
    setUser(null);
    client.clear();
  }, [client]);
  useEffect(() => {
    let active = true;
    if (!localStorage.getItem(TOKEN_KEY)) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    restoreSession()
      .then((user) => {
        if (active) {
          setUser(user);
          if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
          else {
            setError(null);
            client.clear();
          }
        }
      })
      .catch((failure: unknown) => {
        if (active && localStorage.getItem(TOKEN_KEY)) setError(failure);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt, client]);
  useEffect(() => {
    const expired = () => logout();
    window.addEventListener(SESSION_EXPIRED_EVENT, expired);
    const storage = (event: StorageEvent) => {
      if (event.key === TOKEN_KEY) window.location.reload();
    };
    window.addEventListener('storage', storage);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, expired);
      window.removeEventListener('storage', storage);
    };
  }, [logout]);
  if (loading)
    return (
      <Center mih="100dvh">
        <Loader aria-label="Se încarcă sesiunea" />
      </Center>
    );
  if (error)
    return (
      <Center mih="100dvh">
        <Stack>
          <ErrorState error={error} onRetry={() => setAttempt((n) => n + 1)} />
        </Stack>
      </Center>
    );
  return (
    <AuthContext.Provider
      value={{
        utilizator,
        isAuthenticated: utilizator !== null,
        hasRole: (...roles) => utilizator !== null && roles.includes(utilizator.rol),
        login: async (email, parola) => {
          const result = await authApi.login(email, parola);
          client.clear();
          saveSession(result.accessToken, result.utilizator);
          setUser(result.utilizator);
        },
        logout,
        updateUser: (user) => {
          setUser(user);
          localStorage.setItem(USER_KEY, JSON.stringify(user));
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth necesită AuthProvider.');
  return auth;
}
