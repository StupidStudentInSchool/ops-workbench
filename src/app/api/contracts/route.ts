import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { S3Storage } from 'coze-coding-dev-sdk';

// 初始化存储
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: "",
  secretKey: "",
  bucketName: process.env.COZE_BUCKET_NAME,
  region: "cn-beijing",
});

// GET - 获取所有合同
export async function GET(request: NextRequest) {
  const client = getSupabaseClient();
  const { searchParams } = new URL(request.url);
  const activeOnly = searchParams.get('active') === 'true';
  const category = searchParams.get('category');
  const withUrl = searchParams.get('withUrl') === 'true';
  
  let query = client
    .from('contracts')
    .select('*')
    .order('sort_order', { ascending: true });
  
  if (activeOnly) {
    query = query.eq('is_active', true);
  }
  
  if (category) {
    query = query.eq('category', category);
  }
  
  const { data, error } = await query;
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  // 如果需要下载链接，为每个文件生成签名URL
  if (withUrl && data) {
    const dataWithUrls = await Promise.all(
      data.map(async (item) => {
        try {
          const downloadUrl = await storage.generatePresignedUrl({
            key: item.file_key,
            expireTime: 3600, // 1小时有效期
          });
          return { ...item, downloadUrl };
        } catch {
          return { ...item, downloadUrl: null };
        }
      })
    );
    return NextResponse.json({ data: dataWithUrls });
  }
  
  return NextResponse.json({ data });
}

// POST - 上传新合同
export async function POST(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const formData = await request.formData();
    
    const file = formData.get('file') as File;
    const name = formData.get('name') as string;
    const description = formData.get('description') as string || '';
    const category = formData.get('category') as string || 'general';
    
    if (!file || !name) {
      return NextResponse.json({ error: '文件和名称为必填项' }, { status: 400 });
    }
    
    // 读取文件内容
    const fileBuffer = Buffer.from(await file.arrayBuffer());
    
    // 上传到对象存储
    const fileKey = await storage.uploadFile({
      fileContent: fileBuffer,
      fileName: `contracts/${Date.now()}_${file.name}`,
      contentType: file.type || 'application/octet-stream',
    });
    
    // 获取当前最大排序号
    const { data: maxOrderData } = await client
      .from('contracts')
      .select('sort_order')
      .order('sort_order', { ascending: false })
      .limit(1);
    
    const sortOrder = maxOrderData && maxOrderData.length > 0 
      ? (maxOrderData[0].sort_order || 0) + 1 
      : 0;
    
    // 保存到数据库
    const { data, error } = await client
      .from('contracts')
      .insert({
        name,
        description,
        category,
        file_key: fileKey,
        file_name: file.name,
        file_size: file.size,
        file_type: file.type,
        sort_order: sortOrder,
        is_active: true,
      })
      .select()
      .single();
    
    if (error) {
      // 删除已上传的文件
      await storage.deleteFile({ fileKey });
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    
    return NextResponse.json({ data });
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : '上传失败';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

// PUT - 更新合同信息
export async function PUT(request: NextRequest) {
  const client = getSupabaseClient();
  const body = await request.json();
  const { id, ...updates } = body;
  
  if (!id) {
    return NextResponse.json({ error: 'ID is required' }, { status: 400 });
  }
  
  const { data, error } = await client
    .from('contracts')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ data });
}

// DELETE - 删除合同
export async function DELETE(request: NextRequest) {
  const client = getSupabaseClient();
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  
  if (!id) {
    return NextResponse.json({ error: 'ID is required' }, { status: 400 });
  }
  
  // 先获取合同信息
  const { data: contract, error: fetchError } = await client
    .from('contracts')
    .select('file_key')
    .eq('id', parseInt(id))
    .single();
  
  if (fetchError || !contract) {
    return NextResponse.json({ error: '合同不存在' }, { status: 404 });
  }
  
  // 删除存储中的文件
  try {
    await storage.deleteFile({ fileKey: contract.file_key });
  } catch {
    // 文件可能已不存在，继续删除数据库记录
  }
  
  // 删除数据库记录
  const { error } = await client
    .from('contracts')
    .delete()
    .eq('id', parseInt(id));
  
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  return NextResponse.json({ success: true });
}

// PATCH - 批量更新排序
export async function PATCH(request: NextRequest) {
  const client = getSupabaseClient();
  const body = await request.json();
  const { items } = body;
  
  if (!items || !Array.isArray(items)) {
    return NextResponse.json({ error: 'Items array is required' }, { status: 400 });
  }
  
  const updatePromises = items.map((item: { id: number; sort_order: number }) =>
    client
      .from('contracts')
      .update({ sort_order: item.sort_order, updated_at: new Date().toISOString() })
      .eq('id', item.id)
  );
  
  const results = await Promise.all(updatePromises);
  const errors = results.filter(r => r.error);
  
  if (errors.length > 0) {
    return NextResponse.json({ error: '部分更新失败' }, { status: 500 });
  }
  
  return NextResponse.json({ success: true, updated: items.length });
}
