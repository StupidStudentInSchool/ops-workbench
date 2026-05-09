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

  // 支持 Range 请求（视频拖动进度条）
  if (range) {
    headers['Range'] = range;
  }

  // 根据不同平台设置 Referer 和 Origin
  if (host.includes('douyin') || host.includes('douyinvod') || host.includes('snssdk') || host.includes('bytevcloud') || host.includes('bytedance') || host.includes('byteimg') || host.includes('bdurl') || host.includes('tiktokcdn')) {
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
      redirect: 'manual', // 不自动跟随重定向
      signal: AbortSignal.timeout(30000),
    });

    // 如果是重定向，手动跟随
    if (resp.status === 301 || resp.status === 302 || resp.status === 303 || resp.status === 307 || resp.status === 308) {
      const location = resp.headers.get('location');
      if (!location) {
        throw new Error(`重定向但无 Location 头 (status: ${resp.status})`);
      }
      // 处理相对路径
      currentUrl = new URL(location, currentUrl).href;
      continue;
    }

    return resp;
  }

  throw new Error('重定向次数过多');
}

// GET - 代理下载/预览视频（解决跨域和防盗链问题）
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const videoUrl = searchParams.get('url');
  const title = searchParams.get('title') || 'video';
  const mode = searchParams.get('mode') || 'download'; // download 或 preview

  // 下载模式必须登录，预览模式不要求（<video>标签无法带header）
  if (mode === 'download') {
    const auth = await extractAuth(request);
    if (!auth.userId) {
      return NextResponse.json({ error: '请先登录后再使用' }, { status: 401 });
    }
  }

  if (!videoUrl) {
    return NextResponse.json({ error: '缺少视频地址' }, { status: 400 });
  }

  try {
    // 获取 Range header（视频拖动进度条时浏览器会发）
    const range = request.headers.get('range') || undefined;

    // 使用手动重定向的方式请求视频
    let resp = await fetchWithRedirects(videoUrl, 10, range);

    // 如果第一次失败（403/370403），尝试桌面端 UA
    if (resp.status === 403 || resp.status === 404) {
      const fallbackHeaders = buildHeaders(videoUrl, range);
      fallbackHeaders['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
      resp = await fetchWithRedirects(videoUrl, 10, range);
    }

    if (!resp.ok && resp.status !== 206) {
      // 检查是否返回了 JSON 错误（如 370403）
      let errorMsg = `视频源请求失败(${resp.status})`;
      try {
        const errorData = await resp.json() as { code?: number; message?: string };
        if (errorData.message) {
          errorMsg = `视频下载失败: ${errorData.message}（错误码: ${errorData.code || resp.status}）`;
        }
      } catch {
        // 非 JSON 响应，使用默认错误信息
      }

      return NextResponse.json(
        { error: `${errorMsg}，视频链接可能已过期，请重新解析后再试` },
        { status: resp.status }
      );
    }

    const contentType = resp.headers.get('content-type') || 'video/mp4';
    const contentLength = resp.headers.get('content-length');
    const contentRange = resp.headers.get('content-range');
    const body = resp.body;
    const status = resp.status; // 200 或 206（部分内容）

    if (!body) {
      return NextResponse.json({ error: '视频数据为空' }, { status: 500 });
    }

    const responseHeaders: Record<string, string> = {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
      'Access-Control-Allow-Origin': '*',
    };

    if (contentLength) {
      responseHeaders['Content-Length'] = contentLength;
    }

    // 支持 Range 请求（视频拖动进度条）
    if (contentRange) {
      responseHeaders['Content-Range'] = contentRange;
    }

    // 下载模式设置 Content-Disposition
    if (mode === 'download') {
      const safeTitle = title.replace(/[^\u4e00-\u9fa5a-zA-Z0-9_-]/g, '_').slice(0, 50);
      const fileName = `${safeTitle}.mp4`;
      responseHeaders['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`;
    }

    return new NextResponse(body, {
      status,
      headers: responseHeaders,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '下载失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
