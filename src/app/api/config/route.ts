import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// GET - 获取配置
export async function GET(request: NextRequest) {
  const client = getSupabaseClient();
  const { searchParams } = new URL(request.url);
  const key = searchParams.get('key');
  
  if (key) {
    const { data, error } = await client
      .from('site_config')
      .select('*')
      .eq('config_key', key)
      .maybeSingle();
    
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    
    return NextResponse.json({ data });
  }
  
  // 获取所有配置
  const { data, error } = await client
    .from('site_config')
    .select('*');
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  // 转换为对象格式
  const config: Record<string, unknown> = {};
  data?.forEach((item: { config_key: string; config_value: unknown }) => {
    config[item.config_key] = item.config_value;
  });
  
  return NextResponse.json({ data: config });
}

// POST - 创建或更新配置 (upsert)
export async function POST(request: NextRequest) {
  const client = getSupabaseClient();
  const body = await request.json();
  const { key, value } = body;
  
  if (!key) {
    return NextResponse.json({ error: 'Key is required' }, { status: 400 });
  }
  
  // 先尝试更新现有记录
  const { data: existing, error: selectError } = await client
    .from('site_config')
    .select('id')
    .eq('config_key', key)
    .maybeSingle();
  
  if (selectError) {
    return NextResponse.json({ error: selectError.message }, { status: 500 });
  }
  
  let data, error;
  
  if (existing) {
    // 更新现有记录
    const result = await client
      .from('site_config')
      .update({ config_value: value, updated_at: new Date().toISOString() })
      .eq('id', existing.id)
      .select()
      .single();
    data = result.data;
    error = result.error;
  } else {
    // 插入新记录
    const result = await client
      .from('site_config')
      .insert({ config_key: key, config_value: value })
      .select()
      .single();
    data = result.data;
    error = result.error;
  }
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ data });
}

// DELETE - 删除配置
export async function DELETE(request: NextRequest) {
  const client = getSupabaseClient();
  const { searchParams } = new URL(request.url);
  const key = searchParams.get('key');
  
  if (!key) {
    return NextResponse.json({ error: 'Key is required' }, { status: 400 });
  }
  
  const { error } = await client
    .from('site_config')
    .delete()
    .eq('config_key', key);
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ success: true });
}
