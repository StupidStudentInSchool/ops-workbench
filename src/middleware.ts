import { NextRequest, NextResponse } from 'next/server';

// 需要登录才能操作的 API（写操作）
const protectedApiRoutes = ['/api/projects', '/api/tools', '/api/skills', '/api/config'];

// 简单验证 token 格式: userId_token
function isValidToken(token: string | null | undefined): boolean {
  if (!token) return false;
  const parts = token.split('_');
  if (parts.length >= 1) {
    const userId = parseInt(parts[0], 10);
    return !isNaN(userId) && userId > 0;
  }
  return false;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // 从 cookie 或 Authorization header 获取 token
  const cookieToken = request.cookies.get('token')?.value;
  const authHeader = request.headers.get('Authorization')?.replace('Bearer ', '');
  const token = cookieToken || authHeader || null;

  // ========== API 路由保护 ==========
  // 检查是否是受保护的 API（只保护写操作）
  const isProtectedApi = protectedApiRoutes.some(route => 
    pathname.startsWith(route)
  );

  if (isProtectedApi) {
    const method = request.method;
    
    // 只保护 POST、PUT、DELETE、PATCH 方法
    if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
      if (!isValidToken(token)) {
        return NextResponse.json(
          { error: '未登录，请先登录' },
          { status: 401 }
        );
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // 匹配所有受保护的 API
    '/api/projects/:path*',
    '/api/tools/:path*',
    '/api/skills/:path*',
    '/api/config/:path*',
  ],
};
