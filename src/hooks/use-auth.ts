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

  // 检查登录状态 - 优先使用 localStorage
  const checkAuth = useCallback(async () => {
    try {
      // 优先检查 localStorage
      const localToken = localStorage.getItem('auth_token');
      const localUser = localStorage.getItem('auth_user');
      
      if (localToken && localUser) {
        const user = JSON.parse(localUser);
        setAuthState({
          isAuthenticated: true,
          isAdmin: user.role === 'admin',
          isLoading: false,
          user: user,
        });
        return true;
      }
      
      // 如果 localStorage 没有，尝试检查 cookie
      const res = await fetch('/api/auth/check', {
        credentials: 'include',
      });
      const json = await res.json();
      
      if (json.authenticated && json.user) {
        // 同步到 localStorage
        localStorage.setItem('auth_token', json.token || '');
        localStorage.setItem('auth_user', JSON.stringify(json.user));
        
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
        // 触发自定义事件，让 dashboard 打开登录弹窗
        window.dispatchEvent(new CustomEvent('open-login-dialog'));
      }
      return;
    }
    
    await action();
  }, [authState.isAuthenticated, authState.isLoading]);

  // 获取带认证的 fetch
  const authFetch = useCallback(async (url: string, options: RequestInit = {}) => {
    const headers = new Headers(options.headers as HeadersInit | undefined);
    
    // 优先从 localStorage 获取 token
    const token = localStorage.getItem('auth_token');
    
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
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
