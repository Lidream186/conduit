'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ApiError, apiRequest } from '@/lib/client-api';
import type { AuthState, User } from '@/lib/types';

interface AuthContextValue {
  user: User | null;
  state: AuthState;
  login: (email: string, password: string) => Promise<User>;
  register: (username: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  updateUser: (user: User) => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface DebugUser {
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
  token: string;
}

declare global {
  interface Window {
    __conduit_debug__?: {
      getToken: () => string | null;
      getAuthState: () => 'authenticated' | 'unauthenticated' | 'unavailable' | 'loading';
      getCurrentUser: () => DebugUser | null;
    };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [state, setState] = useState<AuthState>('loading');

  const loadUser = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: User }>('/api/user');
      setUser(data.user);
      setState('authenticated');
    } catch (error) {
      setUser(null);
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
        setState('unauthenticated');
      } else {
        setState('unavailable');
      }
    }
  }, []);

  useEffect(() => {
    void loadUser();
  }, [loadUser]);

  useEffect(() => {
    window.__conduit_debug__ = {
      getToken: () => user?.token ?? null,
      getAuthState: () => state,
      getCurrentUser: () =>
        user
          ? {
              username: user.username,
              email: user.email,
              bio: user.bio,
              image: user.image,
              token: user.token,
            }
          : null,
    };
  }, [user, state]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiRequest<{ user: User }>('/api/users/login', {
      method: 'POST',
      body: JSON.stringify({ user: { email, password } }),
    });
    setUser(data.user);
    setState('authenticated');
    return data.user;
  }, []);

  const register = useCallback(async (username: string, email: string, password: string) => {
    const data = await apiRequest<{ user: User }>('/api/users', {
      method: 'POST',
      body: JSON.stringify({ user: { username, email, password } }),
    });
    setUser(data.user);
    setState('authenticated');
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest<void>('/api/users/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setState('unauthenticated');
    }
  }, []);

  const updateUser = useCallback((next: User) => {
    setUser(next);
    setState('authenticated');
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, state, login, register, logout, updateUser, refresh: loadUser }),
    [user, state, login, register, logout, updateUser, loadUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}

