import { NextRequest } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import bcrypt from 'bcryptjs';

interface AuthResult {
  userId: number | null;
  isAdmin: boolean;
  error?: string;
}

// 从请求中提取用户认证信息
export async function extractAuth(request: NextRequest): Promise<AuthResult> {
  // 优先从 Authorization header 获取 token
  const authHeader = request.headers.get('Authorization');
  let token = authHeader?.replace('Bearer ', '');

  // 备用：从 cookie 获取
  if (!token) {
    token = request.cookies.get('admin_token')?.value;
  }

  // 如果没有 token
  if (!token) {
    return { userId: null, isAdmin: false };
  }

  // 内置管理员
  if (token.startsWith('admin_')) {
    return { userId: null, isAdmin: true };
  }

  // 普通用户 token 格式: userId_token
  const parts = token.split('_');
  if (parts.length >= 1) {
    const userId = parseInt(parts[0], 10);
    if (!isNaN(userId)) {
      // 验证用户是否存在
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

// 获取带 user_id 过滤的查询条件
export function getUserFilter(userId: number | null, isAdmin: boolean) {
  // 管理员可以看所有数据
  if (isAdmin) {
    return {};
  }
  // 普通用户只看自己的数据
  return { user_id: userId };
}
