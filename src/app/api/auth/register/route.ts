import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import bcrypt from 'bcryptjs';

// 注册新用户
export async function POST(request: NextRequest) {
  const client = getSupabaseClient();
  const body = await request.json();
  const { email, password, name } = body;

  if (!email || !password) {
    return NextResponse.json({ error: '邮箱和密码不能为空' }, { status: 400 });
  }

  // 检查邮箱是否已注册
  const { data: existingUser } = await client
    .from('users')
    .select('id')
    .eq('email', email)
    .maybeSingle();

  if (existingUser) {
    return NextResponse.json({ error: '该邮箱已被注册' }, { status: 400 });
  }

  // 密码加密
  const passwordHash = bcrypt.hashSync(password, 10);

  // 创建用户
  const { data, error } = await client
    .from('users')
    .insert({
      email,
      password_hash: passwordHash,
      name: name || email.split('@')[0],
      role: 'user', // 默认普通用户
    })
    .select('id, email, name, role')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, user: data });
}
