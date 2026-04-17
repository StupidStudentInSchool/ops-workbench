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
    
    // 管理员可以看到所有布局（优先看自己的，如果没有就看无归属的）
    if (auth.isAdmin) {
      // 管理员优先看无归属的布局（user_id IS NULL），这是全局默认布局
      query = query.is('user_id', null).limit(1);
    } else if (auth.userId) {
      // 普通用户优先看自己的布局，如果没有就看无归属的
      query = query.or(`user_id.eq.${auth.userId},user_id.is.null`)
        .order('user_id', { ascending: false }) // 优先返回有 user_id 的
        .limit(1);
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

    // 管理员保存无归属的布局（全局默认），普通用户保存自己的布局
    const userIdForLayout = auth.isAdmin ? null : auth.userId;
    
    // 检查是否已存在布局
    let existingQuery = client
      .from('user_layouts')
      .select('id');
    
    if (userIdForLayout) {
      existingQuery = existingQuery.eq('user_id', userIdForLayout);
    } else {
      existingQuery = existingQuery.is('user_id', null);
    }
    
    const { data: existing } = await existingQuery.maybeSingle();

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
