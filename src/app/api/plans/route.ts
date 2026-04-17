import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { extractAuth } from '@/lib/auth-helper';

// GET - 获取所有计划
export async function GET(request: NextRequest) {
  const client = getSupabaseClient();
  const { searchParams } = new URL(request.url);
  const level = searchParams.get('level');
  const parentId = searchParams.get('parent_id');
  
  // 获取认证信息
  const auth = await extractAuth(request);
  
  let query = client
    .from('plans')
    .select('*')
    .order('sort_order', { ascending: true });
  
  if (level) {
    query = query.eq('level', level);
  }
  
  if (parentId) {
    query = query.eq('parent_id', parseInt(parentId));
  }
  
  // 用户隔离：所有登录用户只能看到自己的数据
  if (auth.userId) {
    query = query.eq('user_id', auth.userId);
  } else {
    // 未登录用户看不到任何数据
    query = query.is('user_id', null);
  }
  
  const { data, error } = await query;
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ data });
}

// POST - 创建新计划
export async function POST(request: NextRequest) {
  const client = getSupabaseClient();
  const body = await request.json();
  
  // 获取认证信息
  const auth = await extractAuth(request);
  
  // 未登录用户不能创建计划
  if (!auth.userId && !auth.isAdmin) {
    return NextResponse.json({ error: '请先登录' }, { status: 401 });
  }
  
  const { 
    title, title_en, description, description_en, level, progress, 
    parent_id, status, start_date, end_date, is_goal, goal_date 
  } = body;
  
  if (!title) {
    return NextResponse.json({ error: '标题为必填项' }, { status: 400 });
  }

  // 如果标记为今日目标，自动设置目标日期为今天
  const today = new Date().toISOString().split('T')[0];
  const finalGoalDate = is_goal ? (goal_date || today) : null;
  
  // 获取当前最大排序号（根据用户过滤）
  let orderQuery = client
    .from('plans')
    .select('sort_order')
    .eq('level', level || 'week')
    .eq('user_id', auth.userId)
    .order('sort_order', { ascending: false })
    .limit(1);
  
  const { data: maxOrderData } = await orderQuery;
  
  const sortOrder = maxOrderData && maxOrderData.length > 0 
    ? (maxOrderData[0].sort_order || 0) + 1 
    : 0;
  
  // 所有用户创建的数据都设置 user_id
  const { data, error } = await client
    .from('plans')
    .insert({
      title,
      title_en,
      description,
      description_en,
      level: level || 'week',
      progress: progress || 0,
      parent_id,
      status: status || 'pending',
      start_date: start_date || null,
      end_date: end_date || null,
      is_goal: is_goal || false,
      goal_date: finalGoalDate,
      sort_order: sortOrder,
      user_id: auth.userId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ data });
}

// PUT - 更新计划
export async function PUT(request: NextRequest) {
  const client = getSupabaseClient();
  const body = await request.json();
  const { id, ...updates } = body;
  
  // 获取认证信息
  const auth = await extractAuth(request);
  
  if (!id) {
    return NextResponse.json({ error: 'ID is required' }, { status: 400 });
  }
  
  // 非管理员只能修改自己的计划
  if (!auth.isAdmin && auth.userId) {
    const { data: existing } = await client
      .from('plans')
      .select('user_id')
      .eq('id', id)
      .maybeSingle();
    
    if (existing && existing.user_id !== auth.userId) {
      return NextResponse.json({ error: '无权限修改此计划' }, { status: 403 });
    }
  }
  
  // 处理空字符串日期，转换为 null
  const processedUpdates = { ...updates };
  if (processedUpdates.start_date === '') {
    processedUpdates.start_date = null;
  }
  if (processedUpdates.end_date === '') {
    processedUpdates.end_date = null;
  }
  
  // 处理今日目标
  if (processedUpdates.is_goal === true) {
    const today = new Date().toISOString().split('T')[0];
    processedUpdates.goal_date = processedUpdates.goal_date || today;
  } else if (processedUpdates.is_goal === false) {
    processedUpdates.goal_date = null;
  }
  
  const { data, error } = await client
    .from('plans')
    .update({ 
      ...processedUpdates, 
      updated_at: new Date().toISOString() 
    })
    .eq('id', id)
    .select()
    .single();
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ data });
}

// DELETE - 删除计划
export async function DELETE(request: NextRequest) {
  const client = getSupabaseClient();
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  
  // 获取认证信息
  const auth = await extractAuth(request);
  
  if (!id) {
    return NextResponse.json({ error: 'ID is required' }, { status: 400 });
  }
  
  // 非管理员只能删除自己的计划
  if (!auth.isAdmin && auth.userId) {
    const { data: existing } = await client
      .from('plans')
      .select('user_id')
      .eq('id', parseInt(id))
      .maybeSingle();
    
    if (existing && existing.user_id !== auth.userId) {
      return NextResponse.json({ error: '无权限删除此计划' }, { status: 403 });
    }
  }
  
  const { error } = await client
    .from('plans')
    .delete()
    .eq('id', parseInt(id));
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ success: true });
}
