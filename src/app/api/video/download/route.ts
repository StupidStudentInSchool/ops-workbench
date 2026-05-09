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
    // 根据视频URL域名构建合适的请求头
    const urlObj = new URL(videoUrl);
    const host = urlObj.hostname;
    
    // 基础请求头
    const headers: Record<string, string> = {
      'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
      'Accept': '*/*',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Accept-Encoding': 'identity', // 不压缩，避免解压问题
      'Connection': 'keep-alive',
    };

    // 根据不同平台设置Referer
    if (host.includes('douyin') || host.includes('douyinvod') || host.includes('bytevcloud') || host.includes('bytedance')) {
      headers['Referer'] = 'https://www.douyin.com/';
      headers['Origin'] = 'https://www.douyin.com';
      headers['Cookie'] = 'ttwid=1';
    } else if (host.includes('kuaishou') || host.includes('ksv')) {
      headers['Referer'] = 'https://www.kuaishou.com/';
      headers['Origin'] = 'https://www.kuaishou.com';
    } else if (host.includes('xiaohongshu') || host.includes('xhscdn')) {
      headers['Referer'] = 'https://www.xiaohongshu.com/';
      headers['Origin'] = 'https://www.xiaohongshu.com';
    } else if (host.includes('bilibili') || host.includes('bilivideo')) {
      headers['Referer'] = 'https://www.bilibili.com/';
      headers['Origin'] = 'https://www.bilibili.com';
      headers['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    } else if (host.includes('weibo') || host.includes('sina')) {
      headers['Referer'] = 'https://m.weibo.cn/';
      headers['Origin'] = 'https://m.weibo.cn';
    } else {
      headers['Referer'] = urlObj.origin + '/';
    }

    // 第一次请求，尝试获取视频
    let resp = await fetch(videoUrl, {
      headers,
      redirect: 'follow',
      signal: AbortSignal.timeout(60000),
    });

    // 如果403，尝试用桌面端UA重试
    if (resp.status === 403) {
      headers['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
      resp = await fetch(videoUrl, {
        headers,
        redirect: 'follow',
        signal: AbortSignal.timeout(60000),
      });
    }

    // 如果还是403，尝试不带Referer重试
    if (resp.status === 403) {
      delete headers['Referer'];
      delete headers['Origin'];
      resp = await fetch(videoUrl, {
        headers,
        redirect: 'follow',
        signal: AbortSignal.timeout(60000),
      });
    }

    if (!resp.ok) {
      return NextResponse.json(
        { error: `视频源请求失败(${resp.status})，该视频可能有时效限制或平台防盗链，建议复制链接到浏览器下载` },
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
