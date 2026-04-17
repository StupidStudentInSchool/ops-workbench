'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface AuthState {
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  user: { email: string; id?: number; role?: string } | null;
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
      // 先检查 localStorage 中的 token
      const localToken = typeof window !== 'undefined' ? localStorage.getItem('admin_token') : null;
      
      // 如果 localStorage 有 token
      if (localToken) {
        // 检查是否是管理员 token
        const isAdmin = localToken.startsWith('admin_');
        setAuthState({
          isAuthenticated: true,
          isAdmin,
          isLoading: false,
          user: { email: '770502143@qq.com', role: isAdmin ? 'admin' : 'user' },
        });
        return true;
      }
      
      // 否则检查 cookie
      const res = await fetch('/api/auth/check');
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
    const token = typeof window !== 'undefined' ? localStorage.getItem('admin_token') : null;
    const headers = new Headers(options.headers as HeadersInit | undefined);
    
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    
    return fetch(url, {
      ...options,
      headers,
    });
  }, []);
  
  return {
    ...authState,
    checkAuth,
    requireAuth,
    authFetch,
  };
}
