import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// GET - List all meetings
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const limit = parseInt(searchParams.get('limit') || '50');
  const offset = parseInt(searchParams.get('offset') || '0');

  const client = getSupabaseClient();
  
  let query = client
    .from('meetings')
    .select('id, title, date, duration, status, participants, tags, created_at')
    .order('date', { ascending: false })
    .range(offset, offset + limit - 1);

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}

// POST - Create a new meeting
export async function POST(request: NextRequest) {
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
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}
