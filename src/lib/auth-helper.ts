import { NextRequest } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// 从请求中提取用户认证信息
export async function extractAuth(request: NextRequest): Promise<{
  userId: number | null;
  isAdmin: boolean;
  error?: string;
}> {
  // 优先从 Authorization header 获取 token
  const authHeader = request.headers.get('Authorization');
  let token = authHeader?.replace('Bearer ', '');

  // 备用：从 cookie 获取
  if (!token) {
    token = request.cookies.get('admin_token')?.value;
  }

  // 备用：从 URL 查询参数获取（用于 window.open 等无法设 header 的场景）
  if (!token) {
    const { searchParams } = new URL(request.url);
    token = searchParams.get('token') || undefined;
  }

  // 如果没有 token
  if (!token) {
    return { userId: null, isAdmin: false };
  }

  // 解析 token 格式: userId_token
  const parts = token.split('_');
  if (parts.length >= 1) {
    const userId = parseInt(parts[0], 10);
    if (!isNaN(userId)) {
      // 从数据库验证用户
      const client = getSupabaseClient();
      const { data: user } = await client
        .from('users')
        .select('id, role')
        .eq('id', userId)
        .maybeSingle();
      
      if (user) {
        return { 
          userId: user.id, 
          isAdmin: user.role === 'admin' 
        };
      }
    }
  }

  return { userId: null, isAdmin: false };
}
