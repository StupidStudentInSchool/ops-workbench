import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// GET - 获取所有工具
export async function GET(request: NextRequest) {
  const client = getSupabaseClient();
  const { searchParams } = new URL(request.url);
  const activeOnly = searchParams.get('active') === 'true';
  const category = searchParams.get('category');
  
  let query = client
    .from('tools')
    .select('*')
    .order('sort_order', { ascending: true });
  
  if (activeOnly) {
    query = query.eq('is_active', true);
  }
  
  if (category) {
    query = query.eq('category', category);
  }
  
  const { data, error } = await query;
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ data });
}

// POST - 创建工具
export async function POST(request: NextRequest) {
  const client = getSupabaseClient();
  const body = await request.json();
  
  // 排除 id 字段，让数据库自动生成
  const { id, ...insertData } = body;
  
  const { data, error } = await client
    .from('tools')
    .insert(insertData)
    .select()
    .single();
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ data });
}

// PUT - 更新工具
export async function PUT(request: NextRequest) {
  const client = getSupabaseClient();
  const body = await request.json();
  const { id, ...updates } = body;
  
  if (!id) {
    return NextResponse.json({ error: 'ID is required' }, { status: 400 });
  }
  
  const { data, error } = await client
    .from('tools')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ data });
}

// PATCH - 批量更新排序
export async function PATCH(request: NextRequest) {
  const client = getSupabaseClient();
  const body = await request.json();
  const { items } = body; // [{ id: 1, sort_order: 0 }, { id: 2, sort_order: 1 }, ...]
  
  if (!items || !Array.isArray(items)) {
    return NextResponse.json({ error: 'Items array is required' }, { status: 400 });
  }
  
  // 批量更新
  const updatePromises = items.map((item: { id: number; sort_order: number }) =>
    client
      .from('tools')
      .update({ sort_order: item.sort_order, updated_at: new Date().toISOString() })
      .eq('id', item.id)
  );
  
  const results = await Promise.all(updatePromises);
  
  // 检查是否有错误
  const errors = results.filter(r => r.error);
  if (errors.length > 0) {
    return NextResponse.json({ error: '部分更新失败' }, { status: 500 });
  }
  
  return NextResponse.json({ success: true, updated: items.length });
}

// DELETE - 删除工具
export async function DELETE(request: NextRequest) {
  const client = getSupabaseClient();
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  
  if (!id) {
    return NextResponse.json({ error: 'ID is required' }, { status: 400 });
  }
  
  const { error } = await client
    .from('tools')
    .delete()
    .eq('id', parseInt(id));
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ success: true });
}
