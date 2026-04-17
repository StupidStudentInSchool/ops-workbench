import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import bcrypt from 'bcryptjs';

// 内置管理员账号
const ADMIN_EMAIL = '770502143@qq.com';
const ADMIN_PASSWORD = 'linlibin.wd';

// 简单的 token 生成
function generateToken(): string {
  return `${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    // 优先验证内置管理员账号
    if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
      const token = generateToken();

      const response = NextResponse.json({ 
        success: true, 
        message: '登录成功',
        user: { email: ADMIN_EMAIL, role: 'admin' },
        token,
        isAdmin: true,
      });
      
      const isSecure = request.headers.get('x-forwarded-proto') === 'https' || 
                       request.nextUrl.protocol === 'https:';
      
      response.cookies.set('admin_token', `admin_${token}`, {
        httpOnly: true,
        secure: isSecure,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 7,
        path: '/',
      });

      return response;
    }

    // 验证数据库中的用户
    const client = getSupabaseClient();
    const { data: user, error } = await client
      .from('users')
      .select('id, email, password_hash, name, role')
      .eq('email', email)
      .maybeSingle();

    if (error || !user) {
      return NextResponse.json(
        { error: '邮箱或密码错误' },
        { status: 401 }
      );
    }

    // 验证密码
    const isValid = bcrypt.compareSync(password, user.password_hash);
    if (!isValid) {
      return NextResponse.json(
        { error: '邮箱或密码错误' },
        { status: 401 }
      );
    }

    // 生成 token
    const token = generateToken();

    const response = NextResponse.json({ 
      success: true, 
      message: '登录成功',
      user: { 
        id: user.id,
        email: user.email, 
        name: user.name,
        role: user.role 
      },
      token: `${user.id}_${token}`,
      isAdmin: user.role === 'admin',
    });
    
    const isSecure = request.headers.get('x-forwarded-proto') === 'https' || 
                     request.nextUrl.protocol === 'https:';
    
    response.cookies.set('admin_token', `${user.id}_${token}`, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: '登录失败，请重试' },
      { status: 500 }
    );
  }
}
