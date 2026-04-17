import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { extractAuth } from '@/lib/auth-helper';

// 获取用户布局
export async function GET(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const auth = await extractAuth(request);
    
    if (!auth.userId && !auth.isAdmin) {
      return NextResponse.json({ 
        success: false, 
        error: '未登录',
        data: null 
      });
    }

    let query = client
      .from('user_layouts')
      .select('layout_data');
    
    // 管理员只看自己的布局
    if (auth.isAdmin) {
      query = query.eq('user_id', 0); // 使用特殊值标记管理员布局
    } else if (auth.userId) {
      query = query.eq('user_id', auth.userId);
    }
    
    const { data, error } = await query.maybeSingle();

    if (error) {
      console.error('获取布局失败:', error);
      return NextResponse.json({ 
        success: false, 
        error: '获取布局失败',
        data: null 
      });
    }

    return NextResponse.json({ 
      success: true, 
      data: data?.layout_data || null 
    });
  } catch (error) {
    console.error('获取布局异常:', error);
    return NextResponse.json({ 
      success: false, 
      error: '服务器错误',
      data: null 
    });
  }
}

// 保存用户布局
export async function POST(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const auth = await extractAuth(request);
    
    if (!auth.userId && !auth.isAdmin) {
      return NextResponse.json({ 
        success: false, 
        error: '未登录' 
      });
    }

    const body = await request.json();
    const { layoutData } = body;

    // 检查是否已存在布局
    const userIdForLayout = auth.isAdmin ? 0 : auth.userId;
    
    const { data: existing } = await client
      .from('user_layouts')
      .select('id')
      .eq('user_id', userIdForLayout)
      .maybeSingle();

    let data, error;

    if (existing) {
      // 更新
      const result = await client
        .from('user_layouts')
        .update({ 
          layout_data: layoutData,
          updated_at: new Date().toISOString()
        })
        .eq('id', existing.id)
        .select()
        .single();
      data = result.data;
      error = result.error;
    } else {
      // 创建
      const result = await client
        .from('user_layouts')
        .insert({
          user_id: userIdForLayout,
          layout_data: layoutData,
        })
        .select()
        .single();
      data = result.data;
      error = result.error;
    }

    if (error) {
      console.error('保存布局失败:', error);
      return NextResponse.json({ 
        success: false, 
        error: '保存布局失败' 
      });
    }

    return NextResponse.json({ 
      success: true, 
      data 
    });
  } catch (error) {
    console.error('保存布局异常:', error);
    return NextResponse.json({ 
      success: false, 
      error: '服务器错误' 
    });
  }
}
