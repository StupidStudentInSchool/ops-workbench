import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// GET - Get meeting by ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const client = getSupabaseClient();

  const { data, error } = await client
    .from('meetings')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
  }

  return NextResponse.json({ data });
}

// PUT - Update meeting
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const client = getSupabaseClient();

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
  const client = getSupabaseClient();

  const { error } = await client
    .from('meetings')
    .delete()
    .eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
