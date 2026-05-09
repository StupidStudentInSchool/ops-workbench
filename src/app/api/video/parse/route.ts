import { NextRequest, NextResponse } from 'next/server';
import { parseVideoUrl } from '@/lib/video-parsers';
import { extractAuth } from '@/lib/auth-helper';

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

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '解析失败';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
