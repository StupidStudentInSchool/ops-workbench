import { NextRequest, NextResponse } from 'next/server';

// 内置管理员账号（仅用于个人工作台）
const ADMIN_EMAIL = '770502143@qq.com';
const ADMIN_PASSWORD = 'linlibin.wd';

// 简单的 token 生成
function generateToken(): string {
  return `admin_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    // 验证账号密码
    if (email !== ADMIN_EMAIL || password !== ADMIN_PASSWORD) {
      return NextResponse.json(
        { error: '邮箱或密码错误' },
        { status: 401 }
      );
    }

    // 生成 token
    const token = generateToken();

    // 设置 cookie（7天有效期）
    const response = NextResponse.json({ 
      success: true, 
      message: '登录成功',
      user: { email: ADMIN_EMAIL },
      token // 返回 token 供 localStorage 使用
    });
    
    // 判断是否是 HTTPS 环境
    const isSecure = request.headers.get('x-forwarded-proto') === 'https' || 
                     request.nextUrl.protocol === 'https:';
    
    response.cookies.set('admin_token', token, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7天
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
