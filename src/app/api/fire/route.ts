import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { extractAuth } from '@/lib/auth-helper';

// GET - List all FIRE items for current user
export async function GET(request: NextRequest) {
  const auth = await extractAuth(request);
  if (!auth.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const client = getSupabaseClient();
  const { data, error } = await client
    .from('fire_items')
    .select('id, name, amount, type, created_at, updated_at')
    .eq('user_id', auth.userId)
    .order('type', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}

// POST - Create a new FIRE item
export async function POST(request: NextRequest) {
  const auth = await extractAuth(request);
  if (!auth.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { name, amount, type } = body;

  if (!name || amount === undefined || !type) {
    return NextResponse.json({ error: '名称、金额和类型为必填项' }, { status: 400 });
  }

  if (!['income', 'expense', 'asset', 'liability'].includes(type)) {
    return NextResponse.json({ error: '无效的类型' }, { status: 400 });
  }

  const client = getSupabaseClient();
  const { data, error } = await client
    .from('fire_items')
    .insert({
      user_id: auth.userId,
      name,
      amount: Number(amount),
      type,
    })
    .select('id, name, amount, type, created_at, updated_at')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data }, { status: 201 });
}
