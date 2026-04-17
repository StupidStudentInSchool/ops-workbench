import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { extractAuth } from '@/lib/auth-helper';

// GET - Get meeting by ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await extractAuth(request);
  const client = getSupabaseClient();

  // 查询时添加用户过滤
  let query = client
    .from('meetings')
    .select('*')
    .eq('id', id);
    
  if (auth.userId) {
    query = query.eq('user_id', auth.userId);
  } else if (auth.isAdmin) {
    query = query.eq('user_id', auth.userId || 0);
  } else {
    return NextResponse.json({ error: '无权限访问' }, { status: 403 });
  }

  const { data, error } = await query.maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: '会议不存在' }, { status: 404 });
  }

  return NextResponse.json({ data });
}

// PUT - Update meeting
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await extractAuth(request);
  const body = await request.json();
  const client = getSupabaseClient();

  // 先检查是否有权限修改
  if (auth.userId) {
    const { data: existing } = await client
      .from('meetings')
      .select('user_id')
      .eq('id', id)
      .maybeSingle();
    
    if (!existing || existing.user_id !== auth.userId) {
      return NextResponse.json({ error: '无权限修改此会议' }, { status: 403 });
    }
  }

  const updateData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  // Only update provided fields
  if (body.title !== undefined) updateData.title = body.title;
  if (body.date !== undefined) updateData.date = body.date;
  if (body.duration !== undefined) updateData.duration = body.duration;
  if (body.audio_url !== undefined) updateData.audio_url = body.audio_url;
  if (body.transcript !== undefined) updateData.transcript = body.transcript;
  if (body.raw_transcript !== undefined) updateData.raw_transcript = body.raw_transcript;
  if (body.summary !== undefined) updateData.summary = body.summary;
  if (body.topics !== undefined) updateData.topics = body.topics;
  if (body.action_items !== undefined) updateData.action_items = body.action_items;
  if (body.participants !== undefined) updateData.participants = body.participants;
  if (body.tags !== undefined) updateData.tags = body.tags;
  if (body.status !== undefined) updateData.status = body.status;

  const { data, error } = await client
    .from('meetings')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}

// DELETE - Delete meeting
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await extractAuth(request);
  const client = getSupabaseClient();

  // 检查权限
  if (auth.userId) {
    const { data: existing } = await client
      .from('meetings')
      .select('user_id')
      .eq('id', id)
      .maybeSingle();
    
    if (!existing || existing.user_id !== auth.userId) {
      return NextResponse.json({ error: '无权限删除此会议' }, { status: 403 });
    }
  }

  const { error } = await client
    .from('meetings')
    .delete()
    .eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
