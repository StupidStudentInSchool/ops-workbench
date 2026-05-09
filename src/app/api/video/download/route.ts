import { NextRequest, NextResponse } from 'next/server';
import { extractAuth } from '@/lib/auth-helper';

// GET - 代理下载视频（解决跨域问题）
export async function GET(request: NextRequest) {
  // 验证登录状态
  const auth = await extractAuth(request);
  if (!auth.userId) {
    return NextResponse.json({ error: '请先登录后再使用' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const videoUrl = searchParams.get('url');
  const title = searchParams.get('title') || 'video';

  if (!videoUrl) {
    return NextResponse.json({ error: '缺少视频地址' }, { status: 400 });
  }

  try {
    // 使用合适的 headers 请求视频源
    const resp = await fetch(videoUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
        'Referer': 'https://www.douyin.com/',
        'Accept': '*/*',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(60000), // 60秒超时
    });

    if (!resp.ok) {
      return NextResponse.json(
        { error: `视频源请求失败: ${resp.status}` },
        { status: resp.status }
      );
    }

    const contentType = resp.headers.get('content-type') || 'video/mp4';
    const body = resp.body;

    if (!body) {
      return NextResponse.json({ error: '视频数据为空' }, { status: 500 });
    }

    // 生成安全的文件名
    const safeTitle = title.replace(/[^\u4e00-\u9fa5a-zA-Z0-9_-]/g, '_').slice(0, 50);
    const fileName = `${safeTitle}.mp4`;

    return new NextResponse(body, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '下载失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
