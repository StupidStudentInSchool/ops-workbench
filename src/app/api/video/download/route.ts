import { NextRequest, NextResponse } from 'next/server';
import { extractAuth } from '@/lib/auth-helper';

// 为请求构建合适的 headers
function buildHeaders(url: string, range?: string): Record<string, string> {
  const urlObj = new URL(url);
  const host = urlObj.hostname;

  const headers: Record<string, string> = {
    'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
    'Accept': '*/*',
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
    'Accept-Encoding': 'identity',
    'Connection': 'keep-alive',
  };

  if (range) {
    headers['Range'] = range;
  }

  // 根据不同平台设置 Referer 和 Origin
  if (host.includes('douyin') || host.includes('douyinvod') || host.includes('snssdk') || host.includes('bytevcloud') || host.includes('bytedance') || host.includes('byteimg') || host.includes('bdurl') || host.includes('tiktokcdn') || host.includes('mps-cdn')) {
    headers['Referer'] = 'https://www.douyin.com/';
    headers['Origin'] = 'https://www.douyin.com';
    headers['Cookie'] = 'ttwid=1';
  } else if (host.includes('kuaishou') || host.includes('ksv') || host.includes('kscdn') || host.includes('yximgs')) {
    headers['Referer'] = 'https://www.kuaishou.com/';
    headers['Origin'] = 'https://www.kuaishou.com';
  } else if (host.includes('xiaohongshu') || host.includes('xhscdn') || host.includes('sns-video')) {
    headers['Referer'] = 'https://www.xiaohongshu.com/';
    headers['Origin'] = 'https://www.xiaohongshu.com';
  } else if (host.includes('bilibili') || host.includes('bilivideo') || host.includes('akamaized')) {
    headers['Referer'] = 'https://www.bilibili.com/';
    headers['Origin'] = 'https://www.bilibili.com';
    headers['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
  } else if (host.includes('weibo') || host.includes('sina') || host.includes('fvideo')) {
    headers['Referer'] = 'https://m.weibo.cn/';
    headers['Origin'] = 'https://m.weibo.cn';
  } else {
    headers['Referer'] = urlObj.origin + '/';
  }

  return headers;
}

// 手动跟随重定向，每次重定向都带上正确的 headers
async function fetchWithRedirects(url: string, maxRedirects = 10, range?: string): Promise<Response> {
  let currentUrl = url;

  for (let i = 0; i < maxRedirects; i++) {
    const headers = buildHeaders(currentUrl, range);

    const resp = await fetch(currentUrl, {
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(30000),
    });

    if (resp.status === 301 || resp.status === 302 || resp.status === 303 || resp.status === 307 || resp.status === 308) {
      const location = resp.headers.get('location');
      if (!location) {
        throw new Error(`重定向但无 Location 头 (status: ${resp.status})`);
      }
      currentUrl = new URL(location, currentUrl).href;
      continue;
    }

    return resp;
  }

  throw new Error('重定向次数过多');
}

// 将视频下载到 /tmp 并返回本地文件路径
async function downloadToTemp(videoUrl: string, tempPath: string): Promise<{ size: number; contentType: string }> {
  const resp = await fetchWithRedirects(videoUrl, 10);

  if (!resp.ok) {
    // 检查 JSON 错误（如 370403）
    let errorMsg = `视频源请求失败(${resp.status})`;
    try {
      const errorData = await resp.json() as { code?: number; message?: string };
      if (errorData.message) {
        errorMsg = `视频CDN拒绝访问: ${errorData.message}（错误码: ${errorData.code || resp.status}）`;
      }
    } catch {
      // 非 JSON 响应
    }
    throw new Error(errorMsg);
  }

  const contentType = resp.headers.get('content-type') || 'video/mp4';

  if (!resp.body) {
    throw new Error('视频数据为空');
  }

  // 流式写入 /tmp
  const { writeFileSync } = await import('fs');
  const arrayBuffer = await resp.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  writeFileSync(tempPath, buffer);

  return { size: buffer.length, contentType };
}

// GET - 代理下载/预览视频
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const videoUrl = searchParams.get('url');
  const title = searchParams.get('title') || 'video';
  const mode = searchParams.get('mode') || 'download';
  const videoId = searchParams.get('id'); // 用于缓存

  const cacheKey = searchParams.get('cacheKey');

  // 下载模式必须登录
  if (mode === 'download') {
    const auth = await extractAuth(request);
    if (!auth.userId) {
      return NextResponse.json({ error: '请先登录后再使用' }, { status: 401 });
    }
  }

  // 必须提供 url 或 cacheKey
  if (!videoUrl && !cacheKey) {
    return NextResponse.json({ error: '缺少视频地址' }, { status: 400 });
  }

  try {
    // 尝试从 /tmp 缓存读取（解析时已经预下载）
    const { existsSync, readFileSync, statSync } = await import('fs');
    const resolvedCacheKey = cacheKey || videoId || videoUrl!.replace(/[^a-zA-Z0-9]/g, '_').slice(-80);
    const tempPath = `/tmp/video_${resolvedCacheKey}.mp4`;

    let videoBuffer: Buffer;
    let contentType = 'video/mp4';

    if (existsSync(tempPath)) {
      // 从缓存读取
      const stat = statSync(tempPath);
      // 缓存超过30分钟则重新下载（需要有videoUrl才能重新下载）
      const isExpired = Date.now() - stat.mtimeMs > 30 * 60 * 1000;
      if (!isExpired || !videoUrl) {
        videoBuffer = readFileSync(tempPath);
      } else {
        // 过期，重新下载
        const result = await downloadToTemp(videoUrl, tempPath);
        videoBuffer = readFileSync(tempPath);
        contentType = result.contentType;
      }
    } else if (videoUrl) {
      // 无缓存，下载到 /tmp
      const result = await downloadToTemp(videoUrl, tempPath);
      videoBuffer = readFileSync(tempPath);
      contentType = result.contentType;
    } else {
      return NextResponse.json({ error: '缓存已过期且无法重新下载，请重新解析' }, { status: 404 });
    }

    // 处理 Range 请求
    const range = request.headers.get('range');
    if (range && mode === 'preview') {
      const fileSize = videoBuffer.length;
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunk = videoBuffer.subarray(start, end + 1);

      return new NextResponse(new Uint8Array(chunk), {
        status: 206,
        headers: {
          'Content-Type': contentType,
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Content-Length': String(chunk.length),
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'public, max-age=1800',
          'Access-Control-Allow-Origin': '*',
        },
      });
    }

    // 全量返回
    const responseHeaders: Record<string, string> = {
      'Content-Type': contentType,
      'Content-Length': String(videoBuffer.length),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=1800',
      'Access-Control-Allow-Origin': '*',
    };

    if (mode === 'download') {
      const safeTitle = title.replace(/[^\u4e00-\u9fa5a-zA-Z0-9_-]/g, '_').slice(0, 50);
      const fileName = `${safeTitle}.mp4`;
      responseHeaders['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`;
    }

    return new NextResponse(new Uint8Array(videoBuffer), {
      status: 200,
      headers: responseHeaders,
    });

  } catch (error) {
    const message = error instanceof Error ? error.message : '下载失败';
    return NextResponse.json(
      { error: `${message}，视频链接可能已过期，请重新解析后再试` },
      { status: 500 }
    );
  }
}
