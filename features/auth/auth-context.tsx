'use client';

import React, { createContext, useContext, ReactNode, useState, useEffect, useCallback } from 'react';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { User, LoginCredentials, RegisterData } from '@/types';
import { apiClient } from '@/lib/api-client';
import { subscribeToApiMutations } from '@/lib/app-mutation-events';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<User>;
  register: (data: RegisterData) => Promise<User>;
  logout: () => Promise<void>;
  googleLogin: (credential: string, role?: 'tenant' | 'landlord') => Promise<User>;
  refreshUser: () => Promise<void>;
  switchRole: (role: 'TENANT' | 'LANDLORD' | 'MODERATOR' | 'ADMIN' | 'SUPER_ADMIN') => Promise<User>;
  activeRole: 'tenant' | 'landlord' | 'moderator' | 'admin' | 'super_admin' | null;
  availableRoles: string[];
  effectivePermissions: string[];
  isSwitchingRole: boolean;
  userVersion: number;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [userVersion, setUserVersion] = useState(0);
  const [isSwitchingRole, setIsSwitchingRole] = useState(false);

  // Initialize and restore session on mount
  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      const token = typeof window !== 'undefined' ? localStorage.getItem('basha_vara_token') : null;

      if (token) {
        try {
          const liveUser = await apiClient.auth.getMe();
          if (isMounted) {
            setUser({
              ...liveUser,
              roles: liveUser.roles || [],
              permissions: liveUser.permissions || [],
            });
          }
        } catch (error) {
          // Token expired or invalid
          console.error('Failed to restore session:', error);
          if (isMounted) {
            localStorage.removeItem('basha_vara_token');
            setUser(null);
          }
        }
      }

      if (isMounted) {
        setIsLoading(false);
      }
    }

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let subscription: { remove: () => Promise<void> } | undefined;
    App.addListener('appUrlOpen', async ({ url }) => {
      if (!url.startsWith('bashavara://auth/callback')) return;

      const token = new URL(url).searchParams.get('token');
      if (!token) return;

      localStorage.setItem('basha_vara_token', token);
      await Browser.close().catch(() => undefined);
      try {
        const liveUser = await apiClient.auth.getMe();
        setUser({
          ...liveUser,
          roles: liveUser.roles || [],
          permissions: liveUser.permissions || [],
        });
        const destination = liveUser.roles?.includes('landlord')
          ? '/landlord/dashboard'
          : liveUser.roles?.includes('moderator') || liveUser.roles?.includes('admin') || liveUser.roles?.includes('super_admin')
          ? '/admin/dashboard'
          : '/tenant/dashboard';
        window.location.assign(destination);
      } catch {
        localStorage.removeItem('basha_vara_token');
      }
    }).then((handle) => {
      subscription = handle;
    });

    return () => {
      subscription?.remove();
    };
  }, []);

  const login = async (credentials: LoginCredentials): Promise<User> => {
    setIsLoading(true);
    try {
      const result = await apiClient.auth.login(credentials);
      setUser({
        ...result.user,
        roles: result.user.roles || [],
        permissions: result.user.permissions || [],
      });
      return result.user;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: RegisterData): Promise<User> => {
    setIsLoading(true);
    try {
      const result = await apiClient.auth.register(data);
      setUser({
        ...result.user,
        roles: result.user.roles || [],
        permissions: result.user.permissions || [],
      });
      return result.user;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async (): Promise<void> => {
    setIsLoading(true);
    try {
      await apiClient.auth.logout();
    } finally {
      setUser(null);
      setIsLoading(false);
    }
  };

  const googleLogin = async (credential: string, role?: 'tenant' | 'landlord'): Promise<User> => {
    setIsLoading(true);
    try {
      const result = await apiClient.auth.googleLogin(credential, role);
      setUser({
        ...result.user,
        roles: result.user.roles || [],
        permissions: result.user.permissions || [],
      });
      return result.user;
    } finally {
      setIsLoading(false);
    }
  };

  const switchRole = useCallback(async (role: 'TENANT' | 'LANDLORD' | 'MODERATOR' | 'ADMIN' | 'SUPER_ADMIN'): Promise<User> => {
    if (isSwitchingRole) throw new Error('A role switch is already in progress');
    setIsSwitchingRole(true);
    try {
      await apiClient.users.switchActiveRole(role);
      const liveUser = await apiClient.auth.getMe();
      setUser(liveUser);
      setUserVersion(prev => prev + 1);
      return liveUser;
    } finally {
      setIsSwitchingRole(false);
    }
  }, [isSwitchingRole]);

  const refreshUser = useCallback(async (): Promise<void> => {
    try {
      const liveUser = await apiClient.auth.getMe();
      setUser(prev => ({
        ...liveUser,
        roles: liveUser.roles || [],
        permissions: liveUser.permissions || [],
      }));
      setUserVersion(prev => prev + 1);
    } catch (error) {
      console.error('Failed to refresh user:', error);
    }
  }, []);

  useEffect(() => subscribeToApiMutations(({ endpoint, method, crossTab }) => {
    if ((crossTab || method === 'REALTIME') && endpoint.includes('/users')) void refreshUser();
  }), [refreshUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        googleLogin,
        refreshUser,
        switchRole,
        activeRole: user?.activeRole ?? user?.role ?? null,
        availableRoles: user?.roles || [],
        effectivePermissions: user?.effectivePermissions || user?.permissions || [],
        isSwitchingRole,
        userVersion,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
