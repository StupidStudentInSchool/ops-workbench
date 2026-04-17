import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { extractAuth } from '@/lib/auth-helper';

// GET - List all meetings
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const limit = parseInt(searchParams.get('limit') || '50');
  const offset = parseInt(searchParams.get('offset') || '0');

  // 获取认证信息
  const auth = await extractAuth(request);
  
  const client = getSupabaseClient();
  
  let query = client
    .from('meetings')
    .select('id, title, date, duration, status, participants, tags, created_at')
    .order('date', { ascending: false })
    .range(offset, offset + limit - 1);

  if (status) {
    query = query.eq('status', status);
  }
  
  // 数据隔离：用户只能看到自己的会议记录
  if (auth.userId) {
    query = query.eq('user_id', auth.userId);
  } else if (auth.isAdmin) {
    query = query.eq('user_id', auth.userId || 0);
  } else {
    // 未登录用户看不到任何数据
    return NextResponse.json({ data: [] });
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}

// POST - Create a new meeting
export async function POST(request: NextRequest) {
  // 获取认证信息
  const auth = await extractAuth(request);
  
  // 未登录不能创建会议
  if (!auth.userId && !auth.isAdmin) {
    return NextResponse.json({ error: '请先登录' }, { status: 401 });
  }
  
  const body = await request.json();
  const { title, date, participants, tags } = body;

  const client = getSupabaseClient();

  const { data, error } = await client
    .from('meetings')
    .insert({
      title: title || '未命名会议',
      date: date || new Date().toISOString(),
      participants: participants || [],
      tags: tags || [],
      status: 'draft',
      transcript: [],
      topics: [],
      action_items: [],
      user_id: auth.userId, // 关联用户
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}
