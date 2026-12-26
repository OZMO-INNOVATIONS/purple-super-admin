import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { env } from '@/constants/env';
import { hasPermission, isSuperAdmin, type Permission } from '@/constants/permissions';
import { adminApi } from '@/services/api/adminApi';
import { setUnauthorizedHandler } from '@/services/api/client';
import { ApiError, normalizeErrorMessage } from '@/services/api/errors';
import { getSupabaseClient } from '@/services/supabase/client';
import type { AdminMeResponse, AdminRoleCode } from '@/types/api';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  admin: AdminMeResponse | null;
  roleCode: AdminRoleCode | undefined;
  permissions: string[];
  isLoading: boolean;
  isAuthenticated: boolean;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  sendPhoneOtp: (phone: string) => Promise<void>;
  verifyPhoneOtp: (phone: string, token: string) => Promise<void>;
  signOut: (scope?: 'local' | 'global') => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  refreshAdminProfile: () => Promise<void>;
  can: (required?: Permission | readonly Permission[]) => boolean;
  isSuperAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const activeUserIdRef = useRef<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [admin, setAdmin] = useState<AdminMeResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadAdminMe = useCallback(async () => {
    const res = await adminApi.me();
    setAdmin(res.data);
    setAuthError(null);
    return res.data;
  }, []);

  const clearState = useCallback(() => {
    activeUserIdRef.current = null;
    setSession(null);
    setAdmin(null);
    void queryClient.cancelQueries();
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearState();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearState]);

  useEffect(() => {
    let active = true;

    if (!env.isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }

    const supabase = getSupabaseClient();

    const bootstrap = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!active) return;

        if (data.session) {
          setSession(data.session);
          try {
            await loadAdminMe();
          } catch (err) {
            if (!active) return;
            if (err instanceof ApiError && (err.isUnauthorized || err.isForbidden)) {
              setAuthError(err.message);
              await supabase.auth.signOut({ scope: 'local' });
              clearState();
            } else {
              setAuthError(normalizeErrorMessage(err));
            }
          }
        }
      } catch (err) {
        if (active) setAuthError(normalizeErrorMessage(err));
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void bootstrap();

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      const nextUserId = nextSession?.user?.id ?? null;
      if (!nextSession || event === 'SIGNED_OUT') {
        clearState();
        return;
      }
      if (activeUserIdRef.current && activeUserIdRef.current !== nextUserId) {
        void queryClient.cancelQueries();
        queryClient.clear();
      }
      activeUserIdRef.current = nextUserId;
      setSession(nextSession);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [clearState, loadAdminMe, queryClient]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setAuthError(null);
      if (!env.isSupabaseConfigured) {
        throw new Error(
          'Supabase environment variables are missing. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
        );
      }

      const supabase = getSupabaseClient();
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!data.session) throw new Error('Unable to establish a secure admin session.');

      setSession(data.session);
      try {
        await loadAdminMe();
      } catch (err) {
        await supabase.auth.signOut({ scope: 'local' });
        clearState();
        if (err instanceof ApiError) {
          throw new Error(
            err.isForbidden
              ? 'This account is not authorized as an active PURPLE administrator.'
              : err.message,
          );
        }
        throw err;
      }
    },
    [clearState, loadAdminMe],
  );

  const sendPhoneOtp = useCallback(async (phone: string) => {
    setAuthError(null);
    if (!env.isSupabaseConfigured) {
      throw new Error(
        'Supabase environment variables are missing. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
      );
    }
    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.signInWithOtp({ phone });
    if (error) throw error;
  }, []);

  const verifyPhoneOtp = useCallback(
    async (phone: string, token: string) => {
      setAuthError(null);
      if (!env.isSupabaseConfigured) {
        throw new Error(
          'Supabase environment variables are missing. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
        );
      }
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.auth.verifyOtp({
        phone,
        token,
        type: 'sms',
      });
      if (error) throw error;
      if (!data.session) throw new Error('Unable to verify OTP and establish an admin session.');

      setSession(data.session);
      try {
        await loadAdminMe();
      } catch (err) {
        await supabase.auth.signOut({ scope: 'local' });
        clearState();
        if (err instanceof ApiError) {
          throw new Error(
            err.isForbidden
              ? 'This phone number is not authorized as an active PURPLE administrator.'
              : err.message,
          );
        }
        throw err;
      }
    },
    [clearState, loadAdminMe],
  );

  const signOut = useCallback(
    async (scope: 'local' | 'global' = 'local') => {
      if (env.isSupabaseConfigured) {
        const supabase = getSupabaseClient();
        await supabase.auth.signOut({ scope });
      }
      clearState();
      setAuthError(null);
    },
    [clearState],
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/super-admin/login`,
    });
    if (error) throw error;
  }, []);

  const refreshAdminProfile = useCallback(async () => {
    await loadAdminMe();
  }, [loadAdminMe]);

  const can = useCallback(
    (required?: Permission | readonly Permission[]) => hasPermission(admin?.permissions, required),
    [admin?.permissions],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      admin,
      roleCode: admin?.role_code,
      permissions: admin?.permissions ?? [],
      isLoading,
      isAuthenticated: Boolean(session && admin),
      authError,
      signIn,
      sendPhoneOtp,
      verifyPhoneOtp,
      signOut,
      requestPasswordReset,
      refreshAdminProfile,
      can,
      isSuperAdmin: isSuperAdmin(admin?.role_code),
    }),
    [
      session,
      admin,
      isLoading,
      authError,
      signIn,
      sendPhoneOtp,
      verifyPhoneOtp,
      signOut,
      requestPasswordReset,
      refreshAdminProfile,
      can,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
