import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const token = request.cookies.get('admin_token')?.value;
  
  // 简单验证：token 存在且不为空
  if (!token || token.trim() === '') {
    return NextResponse.json({ 
      authenticated: false,
      user: null
    });
  }
  
  return NextResponse.json({ 
    authenticated: true,
    user: { email: '770502143@qq.com' }
  });
}
