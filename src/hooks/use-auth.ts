'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface AuthState {
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  user: { email: string; id?: number; role?: string; name?: string } | null;
}

export function useAuth() {
  const router = useRouter();
  const [authState, setAuthState] = useState<AuthState>({
    isAuthenticated: false,
    isAdmin: false,
    isLoading: true,
    user: null,
  });

  // 检查登录状态
  const checkAuth = useCallback(async () => {
    try {
      // 从 cookie 检查登录状态，确保发送 credentials
      const res = await fetch('/api/auth/check', {
        credentials: 'include',
      });
      const json = await res.json();
      
      if (json.authenticated) {
        setAuthState({
          isAuthenticated: true,
          isAdmin: json.isAdmin || false,
          isLoading: false,
          user: json.user,
        });
        return true;
      } else {
        setAuthState({
          isAuthenticated: false,
          isAdmin: false,
          isLoading: false,
          user: null,
        });
        return false;
      }
    } catch {
      setAuthState({
        isAuthenticated: false,
        isAdmin: false,
        isLoading: false,
        user: null,
      });
      return false;
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // 需要登录的操作包装器
  const requireAuth = useCallback(async (action: () => Promise<void> | void) => {
    if (authState.isLoading) {
      return;
    }
    
    if (!authState.isAuthenticated) {
      const confirmed = confirm('此功能需要登录后才能使用，是否前往登录？');
      if (confirmed) {
        router.push('/admin');
      }
      return;
    }
    
    await action();
  }, [authState.isAuthenticated, authState.isLoading, router]);

  // 获取带认证的 fetch
  const authFetch = useCallback(async (url: string, options: RequestInit = {}) => {
    const headers = new Headers(options.headers as HeadersInit | undefined);
    
    // 从 cookie 获取 token 并添加到 header
    if (typeof document !== 'undefined') {
      const token = document.cookie
        .split('; ')
        .find(row => row.startsWith('token='))
        ?.split('=')[1];
      
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }

    return fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });
  }, []);

  return {
    ...authState,
    checkAuth,
    requireAuth,
    authFetch,
  };
}
