import { NextRequest, NextResponse } from 'next/server';
import { extractAuth } from '@/lib/auth-helper';

// 根据URL判断需要用什么headers请求CDN
function getCdnRequestHeaders(urlStr: string): Record<string, string> {
  const url = new URL(urlStr);
  const host = url.hostname;

  // 抖音CDN：不能带任何自定义header，否则403
  if (host.includes('douyinvod.com') || host.includes('snssdk.com') || host.includes('bytedance.com')) {
    return {};
  }

  // 快手CDN
  if (host.includes('kuaishou') || host.includes('yximgs.com')) {
    return { 'Referer': 'https://www.kuaishou.com/' };
  }

  // 小红书CDN
  if (host.includes('xiaohongshu') || host.includes('xhscdn.com')) {
    return { 'Referer': 'https://www.xiaohongshu.com/' };
  }

  // B站CDN
  if (host.includes('bilivideo.com') || host.includes('bilibili.com')) {
    return {
      'Referer': 'https://www.bilibili.com/',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    };
  }

  // 微博CDN
  if (host.includes('weibo') || host.includes('f.video.alibabacdn.com')) {
    return { 'Referer': 'https://weibo.com/' };
  }

  // 默认：不带自定义header
  return {};
}

// 带重定向跟踪的下载（流式）
async function fetchVideoStream(urlStr: string): Promise<{ stream: ReadableStream; contentType: string; contentLength?: string }> {
  const headers = getCdnRequestHeaders(urlStr);

  // 第一次请求
  const resp = await fetch(urlStr, {
    redirect: 'manual',
    headers: Object.keys(headers).length > 0 ? headers : undefined,
    signal: AbortSignal.timeout(30000),
  });

  // 处理重定向
  if ([301, 302, 303, 307, 308].includes(resp.status)) {
    const location = resp.headers.get('location');
    if (location) {
      // 重定向后的URL可能换了域名，重新判断headers
      const redirectHeaders = getCdnRequestHeaders(location);
      const resp2 = await fetch(location, {
        redirect: 'manual',
        headers: Object.keys(redirectHeaders).length > 0 ? redirectHeaders : undefined,
        signal: AbortSignal.timeout(30000),
      });

      if (!resp2.ok) {
        // 重试：不带任何header
        const resp3 = await fetch(location, { signal: AbortSignal.timeout(30000) });
        if (!resp3.ok) throw new Error(`下载失败: ${resp3.status}`);
        return {
          stream: resp3.body!,
          contentType: resp3.headers.get('content-type') || 'video/mp4',
          contentLength: resp3.headers.get('content-length') || undefined,
        };
      }

      return {
        stream: resp2.body!,
        contentType: resp2.headers.get('content-type') || 'video/mp4',
        contentLength: resp2.headers.get('content-length') || undefined,
      };
    }
  }

  if (!resp.ok) {
    // 重试：不带任何header
    const resp2 = await fetch(urlStr, { signal: AbortSignal.timeout(30000) });
    if (!resp2.ok) throw new Error(`下载失败: ${resp.status}`);
    return {
      stream: resp2.body!,
      contentType: resp2.headers.get('content-type') || 'video/mp4',
      contentLength: resp2.headers.get('content-length') || undefined,
    };
  }

  return {
    stream: resp.body!,
    contentType: resp.headers.get('content-type') || 'video/mp4',
    contentLength: resp.headers.get('content-length') || undefined,
  };
}

// GET - 流式代理下载/预览视频
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const videoUrl = searchParams.get('url');
  const title = searchParams.get('title') || 'video';
  const mode = searchParams.get('mode') || 'download';
  const cacheKey = searchParams.get('cacheKey');
  const mediaType = searchParams.get('type') || 'video';

  // 下载模式必须登录（支持 Authorization header 或 token 查询参数）
  if (mode === 'download') {
    let userId: number | string | null = null;

    // 优先从 Authorization header 获取
    const auth = await extractAuth(request);
    userId = auth.userId;

    // 如果 header 中没有，尝试从 URL 查询参数获取 token
    if (!userId) {
      const queryToken = searchParams.get('token');
      if (queryToken) {
        try {
          const { createClient } = await import('@supabase/supabase-js');
          const supabase = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
          );
          const { data } = await supabase.auth.getUser(queryToken);
          userId = data.user?.id || null;
        } catch {
          // token 解析失败
        }
      }
    }

    if (!userId) {
      return NextResponse.json({ error: '请先登录后再使用' }, { status: 401 });
    }
  }

  // 必须提供 url 或 cacheKey
  if (!videoUrl && !cacheKey) {
    return NextResponse.json({ error: '缺少视频地址' }, { status: 400 });
  }

  try {
    const { existsSync, readFileSync, statSync, mkdirSync, createReadStream } = await import('fs');

    // 确定视频来源
    let videoStream: ReadableStream;
    let contentType = 'video/mp4';
    let contentLength: string | undefined;

    if (cacheKey) {
      const cachePath = `/tmp/video_cache/${cacheKey}.mp4`;
      if (existsSync(cachePath)) {
        const stat = statSync(cachePath);
        // 缓存30分钟有效
        const isExpired = Date.now() - stat.mtimeMs > 30 * 60 * 1000;
        if (!isExpired) {
          // 从缓存文件流式读取
          const nodeStream = createReadStream(cachePath);
          videoStream = new ReadableStream({
            start(controller) {
              nodeStream.on('data', (chunk: unknown) => controller.enqueue(new Uint8Array(chunk as unknown as ArrayBuffer)));
              nodeStream.on('end', () => controller.close());
              nodeStream.on('error', (err: Error) => controller.error(err));
            },
          });
          contentLength = String(stat.size);
        } else if (videoUrl) {
          const result = await fetchVideoStream(videoUrl);
          videoStream = result.stream;
          contentType = result.contentType;
          contentLength = result.contentLength;
        } else {
          return NextResponse.json({ error: '视频缓存已过期，请重新解析' }, { status: 400 });
        }
      } else if (videoUrl) {
        const result = await fetchVideoStream(videoUrl);
        videoStream = result.stream;
        contentType = result.contentType;
        contentLength = result.contentLength;
      } else {
        return NextResponse.json({ error: '视频缓存已过期，请重新解析' }, { status: 400 });
      }
    } else if (videoUrl) {
      const result = await fetchVideoStream(videoUrl);
      videoStream = result.stream;
      contentType = result.contentType;
      contentLength = result.contentLength;
    } else {
      return NextResponse.json({ error: '缺少视频地址' }, { status: 400 });
    }

    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=1800',
    };

    if (contentLength) {
      headers['Content-Length'] = contentLength;
      headers['Accept-Ranges'] = 'bytes';
    }

    // 下载模式：触发浏览器下载
    if (mode === 'download') {
      const safeTitle = title.replace(/[^\u4e00-\u9fa5a-zA-Z0-9_-]/g, '_');
      const ext = mediaType === 'audio' ? 'mp3' : 'mp4';
      const downloadContentType = mediaType === 'audio' ? 'audio/mpeg' : 'video/mp4';
      headers['Content-Type'] = downloadContentType;
      headers['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(safeTitle)}.${ext}`;
    }

    return new NextResponse(videoStream, { status: 200, headers });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '下载失败';
    console.error('视频下载失败:', message);
    return NextResponse.json({ error: `视频下载失败: ${message}` }, { status: 500 });
  }
}
