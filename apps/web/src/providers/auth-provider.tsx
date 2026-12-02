'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { authService, type LoginPayload, type RegisterPayload } from '../services/auth.service';
import { apiClient } from '../lib/api';
import type { User, AuthResponse } from '../types';
import { SessionExpiredModal } from '../components/auth/SessionExpiredModal';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isSessionExpired: boolean;
  triggerSessionExpired: () => void;
  login: (data: LoginPayload) => Promise<AuthResponse>;
  register: (data: RegisterPayload) => Promise<AuthResponse>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateUser: (updated: Partial<User>) => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSessionExpired, setIsSessionExpired] = useState<boolean>(false);
  const router = useRouter();
  const queryClient = useQueryClient();

  // Listen for session expiry events dispatched by API client
  useEffect(() => {
    const handleExpired = () => {
      setIsSessionExpired(true);
    };
    window.addEventListener('cs:session-expired', handleExpired);
    return () => {
      window.removeEventListener('cs:session-expired', handleExpired);
    };
  }, []);

  // Initialize auth state from storage or /auth/me
  const initAuth = useCallback(async () => {
    try {
      const storedToken = apiClient.getAccessToken();
      if (storedToken) {
        setToken(storedToken);
        const profile = await authService.getProfile();
        setUser(profile);
      }
    } catch {
      // Token may be expired or invalid
      apiClient.setAccessToken(null);
      setUser(null);
      setToken(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  // Keep auth state synchronized if user logs in/out or switches accounts in another tab
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'certischolar_access_token' || e.key === 'accessToken' || e.key === null) {
        const storedToken = apiClient.getAccessToken();
        if (!storedToken) {
          queryClient.clear();
          setUser(null);
          setToken(null);
        } else if (storedToken !== token) {
          queryClient.clear();
          initAuth();
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [token, initAuth, queryClient]);

  const login = async (data: LoginPayload): Promise<AuthResponse> => {
    setIsLoading(true);
    try {
      queryClient.clear();
      const res = await authService.login(data);
      setUser(res.user);
      setToken(res.accessToken);
      return res;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: RegisterPayload): Promise<AuthResponse> => {
    setIsLoading(true);
    try {
      queryClient.clear();
      const res = await authService.register(data);
      setUser(res.user);
      setToken(res.accessToken);
      return res;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async (): Promise<void> => {
    setIsLoading(true);
    try {
      await authService.logout();
    } catch {
      // Continue cleanup regardless of network response
    } finally {
      queryClient.clear();
      setUser(null);
      setToken(null);
      setIsLoading(false);
      router.push('/login');
    }
  };

  const refreshProfile = async (): Promise<void> => {
    try {
      const profile = await authService.getProfile();
      setUser(profile);
    } catch {
      // Ignore profile refresh failure
    }
  };

  const updateUser = useCallback((updated: Partial<User>) => {
    setUser((prev) => (prev ? { ...prev, ...updated } : null));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading,
        isSessionExpired,
        triggerSessionExpired: () => setIsSessionExpired(true),
        login,
        register,
        logout,
        refreshProfile,
        updateUser,
      }}
    >
      {children}
      <SessionExpiredModal
        isOpen={isSessionExpired}
        onSuccess={() => setIsSessionExpired(false)}
      />
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
