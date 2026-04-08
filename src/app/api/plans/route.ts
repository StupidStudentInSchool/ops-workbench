import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// GET - 获取所有计划
export async function GET(request: NextRequest) {
  const client = getSupabaseClient();
  const { searchParams } = new URL(request.url);
  const level = searchParams.get('level');
  const parentId = searchParams.get('parent_id');
  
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
  
  // 获取当前最大排序号
  const { data: maxOrderData } = await client
    .from('plans')
    .select('sort_order')
    .eq('level', level || 'week')
    .order('sort_order', { ascending: false })
    .limit(1);
  
  const sortOrder = maxOrderData && maxOrderData.length > 0 
    ? (maxOrderData[0].sort_order || 0) + 1 
    : 0;
  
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
  
  if (!id) {
    return NextResponse.json({ error: 'ID is required' }, { status: 400 });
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
  
  if (!id) {
    return NextResponse.json({ error: 'ID is required' }, { status: 400 });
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
