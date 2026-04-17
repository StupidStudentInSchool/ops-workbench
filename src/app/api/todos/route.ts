import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { extractAuth } from '@/lib/auth-helper';

// GET - 获取待办事项
export async function GET(request: NextRequest) {
  const client = getSupabaseClient();
  const { searchParams } = new URL(request.url);
  const date = searchParams.get('date');
  const completed = searchParams.get('completed');
  
  // 获取认证信息
  const auth = await extractAuth(request);
  
  let query = client
    .from('todos')
    .select('*')
    .order('priority', { ascending: false })
    .order('created_at', { ascending: false });
  
  if (date) {
    query = query.eq('due_date', date);
  }
  
  if (completed !== null) {
    query = query.eq('completed', completed === 'true');
  }
  
  // 用户隔离：管理员可以看到所有数据，普通用户只看自己的数据或无归属数据
  if (!auth.isAdmin && auth.userId) {
    // 普通用户可以看到自己的数据，以及没有归属的数据（user_id IS NULL）
    query = query.or(`user_id.eq.${auth.userId},user_id.is.null`);
  }
  
  const { data, error } = await query;
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ data });
}

// POST - 创建待办事项
export async function POST(request: NextRequest) {
  const client = getSupabaseClient();
  const body = await request.json();
  
  // 获取认证信息
  const auth = await extractAuth(request);
  
  // 未登录用户不能创建待办
  if (!auth.userId && !auth.isAdmin) {
    return NextResponse.json({ error: '请先登录' }, { status: 401 });
  }
  
  // 排除 id 字段，让数据库自动生成
  const { id, ...insertData } = body;
  
  // 管理员创建的数据不设置 user_id（全局数据），普通用户设置 user_id
  const insertDataWithUser = auth.isAdmin 
    ? insertData 
    : { ...insertData, user_id: auth.userId };
  
  const { data, error } = await client
    .from('todos')
    .insert(insertDataWithUser)
    .select()
    .single();
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ data });
}

// PUT - 更新待办事项
export async function PUT(request: NextRequest) {
  const client = getSupabaseClient();
  const body = await request.json();
  const { id, ...updates } = body;
  
  // 获取认证信息
  const auth = await extractAuth(request);
  
  if (!id) {
    return NextResponse.json({ error: 'ID is required' }, { status: 400 });
  }
  
  // 非管理员只能修改自己的待办或无归属的待办
  if (!auth.isAdmin && auth.userId) {
    const { data: existing } = await client
      .from('todos')
      .select('user_id')
      .eq('id', id)
      .maybeSingle();
    
    if (existing && existing.user_id !== null && existing.user_id !== auth.userId) {
      return NextResponse.json({ error: '无权限修改此待办' }, { status: 403 });
    }
  }
  
  // 如果标记为完成，设置完成时间
  if (updates.completed && !updates.completed_at) {
    updates.completed_at = new Date().toISOString();
  }
  
  const { data, error } = await client
    .from('todos')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ data });
}

// DELETE - 删除待办事项
export async function DELETE(request: NextRequest) {
  const client = getSupabaseClient();
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  
  // 获取认证信息
  const auth = await extractAuth(request);
  
  if (!id) {
    return NextResponse.json({ error: 'ID is required' }, { status: 400 });
  }
  
  // 非管理员只能删除自己的待办或无归属的待办
  if (!auth.isAdmin && auth.userId) {
    const { data: existing } = await client
      .from('todos')
      .select('user_id')
      .eq('id', parseInt(id))
      .maybeSingle();
    
    if (existing && existing.user_id !== null && existing.user_id !== auth.userId) {
      return NextResponse.json({ error: '无权限删除此待办' }, { status: 403 });
    }
  }
  
  const { error } = await client
    .from('todos')
    .delete()
    .eq('id', parseInt(id));
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ success: true });
}
