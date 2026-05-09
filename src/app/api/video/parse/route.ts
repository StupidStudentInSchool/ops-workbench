import { NextRequest, NextResponse } from 'next/server';
import { parseVideoUrl } from '@/lib/video-parsers';
import { extractAuth } from '@/lib/auth-helper';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// POST - 解析视频链接
export async function POST(request: NextRequest) {
  try {
    // 验证登录状态
    const auth = await extractAuth(request);
    if (!auth.userId) {
      return NextResponse.json({ error: '请先登录后再使用' }, { status: 401 });
    }

    const body = await request.json();
    const { url } = body;

    if (!url) {
      return NextResponse.json({ error: '请输入视频链接' }, { status: 400 });
    }

    // 从分享文本中自动提取 URL
    // 支持格式如： "2.00 复制打开抖音，看看【xxx的作品】xxx https://v.douyin.com/xxx/ rRX:/ 06/13"
    const urlPatterns = [
      /https?:\/\/v\.douyin\.com\/[A-Za-z0-9]+\/?/,           // 抖音短链
      /https?:\/\/www\.douyin\.com\/video\/\d+/,               // 抖音长链
      /https?:\/\/v\.kuaishou\.com\/[A-Za-z0-9]+/,             // 快手
      /https?:\/\/xhslink\.com\/[A-Za-z0-9]+/,                 // 小红书短链
      /https?:\/\/www\.xiaohongshu\.com\/explore\/[A-Za-z0-9]+/,// 小红书长链
      /https?:\/\/www\.xiaohongshu\.com\/discovery\/item\/[A-Za-z0-9]+/,// 小红书
      /https?:\/\/www\.bilibili\.com\/video\/BV[A-Za-z0-9]+/,  // B站
      /https?:\/\/b23\.tv\/[A-Za-z0-9]+/,                      // B站短链
      /https?:\/\/m\.bilibili\.com\/video\/BV[A-Za-z0-9]+/,    // B站移动端
      /https?:\/\/video\.weibo\.com\/show\?fid=\d+&mid=\d+/,   // 微博视频
      /https?:\/\/weibo\.com\/\d+\/[A-Za-z0-9]+/,             // 微博
      /https?:\/\/pipix\.com\/[A-Za-z0-9]+/,                   // 皮皮虾
      /https?:\/\/[a-zA-Z0-9.-]+\/[a-zA-Z0-9/_?=&.-]+/,       // 通用URL兜底
    ];

    let extractedUrl = '';
    const inputStr = String(url).trim();
    for (const pattern of urlPatterns) {
      const match = inputStr.match(pattern);
      if (match) {
        extractedUrl = match[0];
        break;
      }
    }

    if (!extractedUrl) {
      return NextResponse.json({ error: '未在输入中找到有效的视频链接，请确认分享内容中包含链接' }, { status: 400 });
    }

    const result = await parseVideoUrl(extractedUrl);

    // 保存解析记录到数据库
    let recordId = '';
    try {
      const { data: inserted } = await getSupabaseClient().from('video_history').insert({
        user_id: auth.userId,
        original_url: extractedUrl,
        title: result.title || null,
        author: result.author || null,
        platform: result.platform || null,
        cover: result.cover || null,
        video_url: result.videoUrl || null,
        audio_url: result.audioUrl || null,
      }).select('id').single();
      recordId = inserted?.id || '';
    } catch (dbError) {
      console.error('保存视频解析记录失败:', dbError);
    }

    // 解析成功后立即预下载视频到 /tmp 缓存
    // 这样即使视频CDN直链过期，用户仍可从缓存下载
    if (result.videoUrl) {
      try {
        const { writeFileSync } = await import('fs');
        const cacheKey = recordId || result.videoUrl.replace(/[^a-zA-Z0-9]/g, '_').slice(-80);
        const tempPath = `/tmp/video_${cacheKey}.mp4`;

        // 构建带正确 headers 的请求
        const urlObj = new URL(result.videoUrl);
        const fetchHeaders: Record<string, string> = {
          'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
          'Accept': '*/*',
          'Accept-Encoding': 'identity',
        };

        // 根据平台设置 Referer
        if (urlObj.hostname.includes('douyin') || urlObj.hostname.includes('douyinvod') ||
            urlObj.hostname.includes('snssdk') || urlObj.hostname.includes('bytevcloud') ||
            urlObj.hostname.includes('mps-cdn') || urlObj.hostname.includes('bdurl')) {
          fetchHeaders['Referer'] = 'https://www.douyin.com/';
          fetchHeaders['Cookie'] = 'ttwid=1';
        } else if (urlObj.hostname.includes('kuaishou') || urlObj.hostname.includes('ksv') || urlObj.hostname.includes('yximgs')) {
          fetchHeaders['Referer'] = 'https://www.kuaishou.com/';
        } else if (urlObj.hostname.includes('xiaohongshu') || urlObj.hostname.includes('xhscdn') || urlObj.hostname.includes('sns-video')) {
          fetchHeaders['Referer'] = 'https://www.xiaohongshu.com/';
        } else if (urlObj.hostname.includes('bilibili') || urlObj.hostname.includes('bilivideo') || urlObj.hostname.includes('akamaized')) {
          fetchHeaders['Referer'] = 'https://www.bilibili.com/';
        } else if (urlObj.hostname.includes('weibo') || urlObj.hostname.includes('sina') || urlObj.hostname.includes('fvideo')) {
          fetchHeaders['Referer'] = 'https://m.weibo.cn/';
        }

        // 手动跟随重定向下载
        let currentUrl = result.videoUrl;
        let downloaded = false;
        for (let redirectCount = 0; redirectCount < 10; redirectCount++) {
          const resp = await fetch(currentUrl, {
            headers: { ...fetchHeaders, ...(currentUrl !== result.videoUrl ? {} : {}) },
            redirect: 'manual',
            signal: AbortSignal.timeout(30000),
          });

          if (resp.status >= 300 && resp.status < 400) {
            const location = resp.headers.get('location');
            if (location) {
              currentUrl = new URL(location, currentUrl).href;
              continue;
            }
          }

          if (resp.ok && resp.body) {
            const arrayBuffer = await resp.arrayBuffer();
            writeFileSync(tempPath, Buffer.from(arrayBuffer));
            downloaded = true;
          }
          break;
        }

        if (downloaded) {
          // 将缓存key传给前端，下载时用这个key而不是原始URL
          result._cacheKey = recordId || cacheKey;
        }
      } catch (cacheError) {
        // 预下载失败不影响解析结果返回
        console.error('视频预下载缓存失败:', cacheError instanceof Error ? cacheError.message : cacheError);
      }
    }

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '解析失败';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

// GET - 获取当前用户的视频解析历史
export async function GET(request: NextRequest) {
  try {
    const auth = await extractAuth(request);
    if (!auth.userId) {
      return NextResponse.json({ error: '请先登录后再使用' }, { status: 401 });
    }

    const { data, error } = await getSupabaseClient()
      .from('video_history')
      .select('*')
      .eq('user_id', auth.userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json({ error: '获取历史记录失败' }, { status: 500 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : '获取历史记录失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
