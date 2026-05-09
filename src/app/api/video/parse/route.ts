import { NextRequest, NextResponse } from 'next/server';
import { parseVideoUrl } from '@/lib/video-parsers';

// POST - 解析视频链接
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url } = body;

    if (!url) {
      return NextResponse.json({ error: '请输入视频链接' }, { status: 400 });
    }

    // 基本格式校验
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      // 可能是没有协议的链接，尝试补全
      try {
        parsedUrl = new URL('https://' + url);
      } catch {
        return NextResponse.json({ error: '链接格式不正确' }, { status: 400 });
      }
    }

    const result = await parseVideoUrl(parsedUrl.href);

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '解析失败';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
