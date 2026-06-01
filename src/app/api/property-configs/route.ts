import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { extractAuth } from '@/lib/auth-helper';

// GET - 获取用户的所有配置
export async function GET(request: NextRequest) {
  try {
    const { userId, error } = await extractAuth(request);
    
    if (!userId) {
      return NextResponse.json(
        { error: error || '未登录' },
        { status: 401 }
      );
    }

    const client = getSupabaseClient();
    const { data, error: dbError } = await client
      .from('property_configs')
      .select('id, name, config, created_at, updated_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (dbError) {
      console.error('Database error:', dbError);
      return NextResponse.json(
        { error: '获取配置失败' },
        { status: 500 }
      );
    }

    return NextResponse.json({ configs: data || [] });
  } catch (error) {
    console.error('Get property configs error:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}

// POST - 创建新配置
export async function POST(request: NextRequest) {
  try {
    const { userId, error } = await extractAuth(request);
    
    if (!userId) {
      return NextResponse.json(
        { error: error || '未登录' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { name, config } = body;

    if (!name || !config) {
      return NextResponse.json(
        { error: '配置名称和参数不能为空' },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();
    const { data, error: dbError } = await client
      .from('property_configs')
      .insert({
        user_id: userId,
        name,
        config,
      })
      .select('id, name, config, created_at, updated_at')
      .single();

    if (dbError) {
      console.error('Database error:', dbError);
      return NextResponse.json(
        { error: '保存配置失败' },
        { status: 500 }
      );
    }

    return NextResponse.json({ config: data });
  } catch (error) {
    console.error('Create property config error:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}

// PUT - 更新配置
export async function PUT(request: NextRequest) {
  try {
    const { userId, error } = await extractAuth(request);
    
    if (!userId) {
      return NextResponse.json(
        { error: error || '未登录' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { id, name, config } = body;

    if (!id) {
      return NextResponse.json(
        { error: '配置ID不能为空' },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();
    
    // 验证配置属于当前用户
    const { data: existing } = await client
      .from('property_configs')
      .select('user_id')
      .eq('id', id)
      .single();

    if (!existing || existing.user_id !== userId) {
      return NextResponse.json(
        { error: '配置不存在或无权修改' },
        { status: 403 }
      );
    }

    const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (name) updateData.name = name;
    if (config) updateData.config = config;

    const { data, error: dbError } = await client
      .from('property_configs')
      .update(updateData)
      .eq('id', id)
      .select('id, name, config, created_at, updated_at')
      .single();

    if (dbError) {
      console.error('Database error:', dbError);
      return NextResponse.json(
        { error: '更新配置失败' },
        { status: 500 }
      );
    }

    return NextResponse.json({ config: data });
  } catch (error) {
    console.error('Update property config error:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}

// DELETE - 删除配置
export async function DELETE(request: NextRequest) {
  try {
    const { userId, error } = await extractAuth(request);
    
    if (!userId) {
      return NextResponse.json(
        { error: error || '未登录' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: '配置ID不能为空' },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();
    
    // 验证配置属于当前用户
    const { data: existing } = await client
      .from('property_configs')
      .select('user_id')
      .eq('id', id)
      .single();

    if (!existing || existing.user_id !== userId) {
      return NextResponse.json(
        { error: '配置不存在或无权删除' },
        { status: 403 }
      );
    }

    const { error: dbError } = await client
      .from('property_configs')
      .delete()
      .eq('id', id);

    if (dbError) {
      console.error('Database error:', dbError);
      return NextResponse.json(
        { error: '删除配置失败' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete property config error:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}
