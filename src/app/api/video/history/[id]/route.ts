import { NextRequest, NextResponse } from 'next/server';
import { extractAuth } from '@/lib/auth-helper';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// DELETE - 删除单条历史记录
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await extractAuth(request);
    if (!auth.userId) {
      return NextResponse.json({ error: '请先登录后再使用' }, { status: 401 });
    }

    const { id } = await params;

    const { error } = await getSupabaseClient()
      .from('video_history')
      .delete()
      .eq('id', id)
      .eq('user_id', auth.userId);

    if (error) {
      return NextResponse.json({ error: '删除失败' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : '删除失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
