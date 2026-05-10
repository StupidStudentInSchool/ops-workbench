import { NextRequest, NextResponse } from 'next/server';
import { extractAuth } from '@/lib/auth-helper';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// GET: 获取当前用户的即梦 sessionid 配置
export async function GET(request: NextRequest) {
  const auth = await extractAuth(request);
  if (!auth.userId) {
    return NextResponse.json({ error: '请先登录后再使用' }, { status: 401 });
  }

  const { data, error } = await getSupabaseClient()
    .from('jimeng_config')
    .select('session_id, updated_at')
    .eq('user_id', auth.userId)
    .single();

  if (error && error.code !== 'PGRST116') {
    return NextResponse.json({ error: '查询配置失败' }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    data: {
      session_id: data?.session_id || '',
      updated_at: data?.updated_at || null,
    },
  });
}

// POST: 保存即梦 sessionid
export async function POST(request: NextRequest) {
  const auth = await extractAuth(request);
  if (!auth.userId) {
    return NextResponse.json({ error: '请先登录后再使用' }, { status: 401 });
  }

  const body = await request.json();
  const sessionId = (body.session_id || '').trim();

  if (!sessionId) {
    return NextResponse.json({ error: 'SessionID 不能为空' }, { status: 400 });
  }

  if (sessionId.length < 10) {
    return NextResponse.json({ error: 'SessionID 格式不正确' }, { status: 400 });
  }

  const { error } = await getSupabaseClient()
    .from('jimeng_config')
    .upsert(
      { user_id: auth.userId, session_id: sessionId, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );

  if (error) {
    return NextResponse.json({ error: '保存配置失败' }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: 'SessionID 保存成功' });
}

// DELETE: 删除即梦 sessionid
export async function DELETE(request: NextRequest) {
  const auth = await extractAuth(request);
  if (!auth.userId) {
    return NextResponse.json({ error: '请先登录后再使用' }, { status: 401 });
  }

  const { error } = await getSupabaseClient()
    .from('jimeng_config')
    .delete()
    .eq('user_id', auth.userId);

  if (error) {
    return NextResponse.json({ error: '删除配置失败' }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: 'SessionID 已删除' });
}
