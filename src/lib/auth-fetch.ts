// 认证 fetch 工具函数 - 从 localStorage 获取 token 并发送

export async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers as HeadersInit | undefined);
  
  // 从 localStorage 获取 token
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('auth_token');
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }
  
  return fetch(url, {
    ...options,
    headers,
  });
}
