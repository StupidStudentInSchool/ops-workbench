import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { extractAuth } from '@/lib/auth-helper';

// PUT - Update a FIRE item
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await extractAuth(request);
  if (!auth.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();
  const { name, amount, type } = body;

  const client = getSupabaseClient();

  // Verify ownership
  const { data: existing } = await client
    .from('fire_items')
    .select('user_id')
    .eq('id', id)
    .single();

  if (!existing || existing.user_id !== auth.userId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (name !== undefined) updates.name = name;
  if (amount !== undefined) updates.amount = Number(amount);
  if (type !== undefined) {
    if (!['income', 'expense', 'asset', 'liability'].includes(type)) {
      return NextResponse.json({ error: '无效的类型' }, { status: 400 });
    }
    updates.type = type;
  }

  const { data, error } = await client
    .from('fire_items')
    .update(updates)
    .eq('id', id)
    .select('id, name, amount, type, created_at, updated_at')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}

// DELETE - Delete a FIRE item
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await extractAuth(request);
  if (!auth.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const client = getSupabaseClient();

  // Verify ownership
  const { data: existing } = await client
    .from('fire_items')
    .select('user_id')
    .eq('id', id)
    .single();

  if (!existing || existing.user_id !== auth.userId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const { error } = await client
    .from('fire_items')
    .delete()
    .eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
