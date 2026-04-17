import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export async function GET(request: NextRequest) {
  const token = request.cookies.get('token')?.value;
  
  // 如果没有 token
  if (!token || token.trim() === '') {
    return NextResponse.json({ 
      authenticated: false,
      isAdmin: false,
      user: null
    });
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
        .select('id, email, name, role')
        .eq('id', userId)
        .maybeSingle();
      
      if (user) {
        return NextResponse.json({ 
          authenticated: true,
          isAdmin: user.role === 'admin',
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role
          }
        });
      }
    }
  }
  
  return NextResponse.json({ 
    authenticated: false,
    isAdmin: false,
    user: null
  });
}
