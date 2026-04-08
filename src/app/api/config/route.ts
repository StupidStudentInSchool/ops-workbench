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
  
  const { data, error } = await client
    .from('site_config')
    .upsert(
      { config_key: key, config_value: value },
      { onConflict: 'config_key' }
    )
    .select()
    .single();
  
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
