import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// 获取用户布局
export async function GET(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    // 从请求头获取用户信息（通过 cookie 中的 session）
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    
    if (!token) {
      return NextResponse.json({ 
        success: false, 
        error: '未登录',
        data: null 
      });
    }

    // 验证用户
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return NextResponse.json({ 
        success: false, 
        error: '未登录',
        data: null 
      });
    }

    const { data, error } = await supabase
      .from('user_layouts')
      .select('layout_data')
      .eq('user_id', user.id)
      .single();

    if (error && error.code !== 'PGRST116') {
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
    const supabase = getSupabaseClient();
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    
    if (!token) {
      return NextResponse.json({ 
        success: false, 
        error: '未登录' 
      });
    }

    // 验证用户
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return NextResponse.json({ 
        success: false, 
        error: '未登录' 
      });
    }

    const body = await request.json();
    const { layoutData } = body;

    if (!layoutData || !Array.isArray(layoutData)) {
      return NextResponse.json({ 
        success: false, 
        error: '无效的布局数据' 
      });
    }

    // 使用 upsert 保存或更新
    const { error } = await supabase
      .from('user_layouts')
      .upsert({
        user_id: user.id,
        layout_data: layoutData,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'user_id'
      });

    if (error) {
      console.error('保存布局失败:', error);
      return NextResponse.json({ 
        success: false, 
        error: '保存布局失败' 
      });
    }

    return NextResponse.json({ 
      success: true 
    });
  } catch (error) {
    console.error('保存布局异常:', error);
    return NextResponse.json({ 
      success: false, 
      error: '服务器错误' 
    });
  }
}
