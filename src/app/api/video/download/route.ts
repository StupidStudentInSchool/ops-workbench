import { NextRequest, NextResponse } from 'next/server';
import { extractAuth } from '@/lib/auth-helper';

// 为初始请求（302跳转源）构建 headers
function buildInitialHeaders(url: string, range?: string): Record<string, string> {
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

  // 仅对302跳转源站（非CDN）设置 Referer
  if (host.includes('snssdk.com') || host.includes('douyin.com') || host.includes('iesdouyin.com')) {
    headers['Referer'] = 'https://www.douyin.com/';
  } else if (host.includes('kuaishou.com') || host.includes('v.kuaishou')) {
    headers['Referer'] = 'https://www.kuaishou.com/';
  } else if (host.includes('xiaohongshu.com') || host.includes('xhslink')) {
    headers['Referer'] = 'https://www.xiaohongshu.com/';
  } else if (host.includes('bilibili.com') || host.includes('b23.tv')) {
    headers['Referer'] = 'https://www.bilibili.com/';
    headers['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
  } else if (host.includes('weibo.com') || host.includes('weibo.cn')) {
    headers['Referer'] = 'https://m.weibo.cn/';
  }
  // CDN 域名（douyinvod, bilivideo, kscdn 等）不设置 Referer
  // 实测抖音CDN带Referer反而403

  return headers;
}

// 为CDN请求构建 headers（精简，不带Referer）
function buildCdnHeaders(range?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Accept': '*/*',
    'Accept-Encoding': 'identity',
    'Connection': 'keep-alive',
  };
  if (range) {
    headers['Range'] = range;
  }
  // CDN 请求不带 Referer、Origin、Cookie、UA
  // 抖音CDN实测：不带这些header反而200，带了反而403
  return headers;
}

// 手动跟随重定向，初始请求带完整headers，CDN请求精简headers
async function fetchWithRedirects(url: string, maxRedirects = 10, range?: string): Promise<Response> {
  let currentUrl = url;
  let isRedirect = false;

  for (let i = 0; i < maxRedirects; i++) {
    // 第一次请求用完整headers（含Referer），302后的CDN请求用精简headers
    const headers = isRedirect ? buildCdnHeaders(range) : buildInitialHeaders(currentUrl, range);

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
      isRedirect = true;
      continue;
    }

    // 非3xx但也不是2xx，尝试精简headers重试一次
    if (!resp.ok && !isRedirect) {
      // 可能CDN不接受自定义headers，直接用精简headers重试
      const retryResp = await fetch(currentUrl, {
        headers: buildCdnHeaders(range),
        redirect: 'manual',
        signal: AbortSignal.timeout(30000),
      });
      if (retryResp.ok || (retryResp.status >= 300 && retryResp.status < 400)) {
        if (retryResp.status >= 300 && retryResp.status < 400) {
          const location = retryResp.headers.get('location');
          if (location) {
            currentUrl = new URL(location, currentUrl).href;
            isRedirect = true;
            continue;
          }
        }
        return retryResp;
      }
    }

    return resp;
  }

  throw new Error('重定向次数过多');
}

// 将视频下载到 /tmp 并返回本地文件路径
async function downloadToTemp(videoUrl: string, tempPath: string): Promise<{ size: number; contentType: string }> {
  let resp = await fetchWithRedirects(videoUrl, 10);

  if (!resp.ok) {
    // 最后一次尝试：完全不带自定义headers
    resp = await fetch(videoUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(30000),
    });
  }

  if (!resp.ok) {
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
  const { writeFileSync, mkdirSync } = await import('fs');
  mkdirSync('/tmp/video_cache', { recursive: true });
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
    const { existsSync, readFileSync, statSync, mkdirSync } = await import('fs');
    mkdirSync('/tmp/video_cache', { recursive: true });

    const resolvedCacheKey = cacheKey || videoUrl!.replace(/[^a-zA-Z0-9]/g, '_').slice(-80);
    const tempPath = `/tmp/video_cache/${resolvedCacheKey}.mp4`;

    let videoBuffer: Buffer;
    let contentType = 'video/mp4';

    if (existsSync(tempPath)) {
      // 从缓存读取
      const stat = statSync(tempPath);
      const isExpired = Date.now() - stat.mtimeMs > 30 * 60 * 1000;
      if (!isExpired || !videoUrl) {
        videoBuffer = readFileSync(tempPath);
      } else {
        const result = await downloadToTemp(videoUrl, tempPath);
        videoBuffer = readFileSync(tempPath);
        contentType = result.contentType;
      }
    } else if (videoUrl) {
      const result = await downloadToTemp(videoUrl, tempPath);
      videoBuffer = readFileSync(tempPath);
      contentType = result.contentType;
    } else {
      return NextResponse.json({ error: '视频缓存已过期，请重新解析' }, { status: 400 });
    }

    // 处理 Range 请求（视频拖动进度条）
    const range = request.headers.get('range');
    if (range && videoBuffer.length > 0) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : videoBuffer.length - 1;
      const chunk = videoBuffer.subarray(start, end + 1);

      return new NextResponse(chunk as unknown as BodyInit, {
        status: 206,
        headers: {
          'Content-Range': `bytes ${start}-${end}/${videoBuffer.length}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(chunk.length),
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=1800',
        },
      });
    }

    if (mode === 'preview') {
      return new NextResponse(videoBuffer as unknown as BodyInit, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(videoBuffer.length),
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'public, max-age=1800',
        },
      });
    }

    // 下载模式：设置 Content-Disposition 触发浏览器下载
    const safeTitle = title.replace(/[^\u4e00-\u9fa5a-zA-Z0-9_-]/g, '_');
    return new NextResponse(videoBuffer as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(safeTitle)}.mp4`,
        'Content-Length': String(videoBuffer.length),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '下载失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
