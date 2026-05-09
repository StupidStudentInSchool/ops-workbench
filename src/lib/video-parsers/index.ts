// 视频解析器 - 各平台解析逻辑

export interface ParseResult {
  title: string;
  author: string;
  platform: string;
  cover: string;
  videoUrl: string;
  audioUrl?: string;
}

export interface PlatformParser {
  name: string;
  key: string;
  patterns: RegExp[];
  parse: (url: string) => Promise<ParseResult>;
}

// 通用请求头 - 模拟移动端浏览器
const MOBILE_HEADERS: Record<string, string> = {
  'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
  'Referer': 'https://www.douyin.com/',
};

const DESKTOP_HEADERS: Record<string, string> = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
};

// 跟随重定向获取最终 URL
async function followRedirect(url: string, headers?: Record<string, string>): Promise<string> {
  try {
    const resp = await fetch(url, {
      headers: headers || MOBILE_HEADERS,
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    });
    return resp.url;
  } catch {
    return url;
  }
}

// 获取页面 HTML
async function fetchHtml(url: string, headers?: Record<string, string>): Promise<string> {
  const resp = await fetch(url, {
    headers: headers || MOBILE_HEADERS,
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
  });
  if (!resp.ok) throw new Error(`请求失败: ${resp.status}`);
  return resp.text();
}

// ─── 抖音 ────────────────────────────────────────
const douyinParser: PlatformParser = {
  name: '抖音',
  key: 'douyin',
  patterns: [
    /douyin\.com/i,
    /iesdouyin\.com/i,
  ],
  parse: async (url: string): Promise<ParseResult> => {
    // 跟随重定向获取真实 URL
    const realUrl = await followRedirect(url);
    
    // 从 URL 中提取视频 ID
    const idMatch = realUrl.match(/\/video\/(\d+)/);
    if (!idMatch) throw new Error('无法识别抖音视频ID');
    const videoId = idMatch[1];

    // 使用抖音 Web API 获取视频信息
    const apiUrl = `https://www.douyin.com/aweme/v1/web/aweme/detail/?aweme_id=${videoId}&aid=6383&cookie_enabled=true`;
    
    const resp = await fetch(apiUrl, {
      headers: {
        ...DESKTOP_HEADERS,
        'Referer': 'https://www.douyin.com/',
      },
      signal: AbortSignal.timeout(10000),
    });

    const json = await resp.json();
    const detail = json?.aweme_detail;
    if (!detail) throw new Error('抖音视频信息获取失败，可能接口已变更');

    // 提取无水印视频地址
    const playAddr = detail.video?.play_addr?.url_list?.[0] || '';
    const videoUrl = playAddr
      .replace('playwm', 'play') // playwm 是有水印版，play 是无水印版
      .replace(/&.*watermark.*/i, '');

    return {
      title: detail.desc || '未知标题',
      author: detail.author?.nickname || '未知作者',
      platform: 'douyin',
      cover: detail.video?.cover?.url_list?.[0] || '',
      videoUrl,
      audioUrl: detail.music?.play_url?.uri || undefined,
    };
  },
};

// ─── 快手 ────────────────────────────────────────
const kuaishouParser: PlatformParser = {
  name: '快手',
  key: 'kuaishou',
  patterns: [
    /kuaishou\.com/i,
    /v\.kuaishou\.com/i,
    /gifshow\.com/i,
    /chenzhongtech\.com/i,
  ],
  parse: async (url: string): Promise<ParseResult> => {
    const realUrl = await followRedirect(url);
    
    // 从 URL 中提取短视频 ID
    const shortIdMatch = realUrl.match(/\/short-video\/([a-zA-Z0-9_-]+)/);
    const photoIdMatch = realUrl.match(/photoId=([a-zA-Z0-9_-]+)/);
    const videoId = shortIdMatch?.[1] || photoIdMatch?.[1];
    
    if (!videoId) throw new Error('无法识别快手视频ID');

    // 获取页面 HTML 解析
    const html = await fetchHtml(realUrl);
    
    // 尝试从页面中提取视频数据
    const videoMatch = html.match(/"playUrl"\s*:\s*"([^"]+)"/);
    const titleMatch = html.match(/"caption"\s*:\s*"([^"]+)"/);
    const authorMatch = html.match(/"name"\s*:\s*"([^"]+)"/);
    const coverMatch = html.match(/"coverUrl"\s*:\s*"([^"]+)"/);

    if (!videoMatch) throw new Error('快手视频解析失败，可能页面结构已变更');

    const videoUrl = videoMatch[1]
      .replace(/\\u002F/g, '/')
      .replace(/&.*watermark.*/i, '');

    return {
      title: titleMatch?.[1]?.replace(/\\u002F/g, '/') || '未知标题',
      author: authorMatch?.[1] || '未知作者',
      platform: 'kuaishou',
      cover: coverMatch?.[1]?.replace(/\\u002F/g, '/') || '',
      videoUrl,
    };
  },
};

// ─── 小红书 ────────────────────────────────────────
const xiaohongshuParser: PlatformParser = {
  name: '小红书',
  key: 'xiaohongshu',
  patterns: [
    /xiaohongshu\.com/i,
    /xhslink\.com/i,
  ],
  parse: async (url: string): Promise<ParseResult> => {
    const realUrl = await followRedirect(url);
    
    // 提取笔记 ID
    const noteMatch = realUrl.match(/\/explore\/([a-zA-Z0-9]+)/);
    const noteId = noteMatch?.[1];
    if (!noteId) throw new Error('无法识别小红书笔记ID');

    const html = await fetchHtml(realUrl, DESKTOP_HEADERS);
    
    // 小红书将数据嵌入 __INITIAL_STATE__ 中
    const stateMatch = html.match(/__INITIAL_STATE__\s*=\s*([\s\S]+?)\s*<\/script>/);
    if (!stateMatch) throw new Error('小红书页面数据提取失败');

    let state: Record<string, unknown>;
    try {
      state = JSON.parse(stateMatch[1]);
    } catch {
      throw new Error('小红书页面数据解析失败');
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const noteData = (state as any)?.Note?.noteInfoMap?.[noteId]?.note;
    if (!noteData) throw new Error('小红书笔记信息获取失败');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const videoData = noteData.video as any;
    const videoUrl = videoData?.consumer?.originVideoKey 
      || (videoData?.url as string) 
      || '';

    if (!videoUrl) throw new Error('该小红书内容可能不是视频类型');

    return {
      title: (noteData.title as string) || '未知标题',
      author: (noteData.user as Record<string, string>)?.nickname || '未知作者',
      platform: 'xiaohongshu',
      cover: (videoData?.cover as string) || '',
      videoUrl: videoUrl.startsWith('http') ? videoUrl : `https://sns-video-bd.xhscdn.com${videoUrl}`,
    };
  },
};

// ─── B站 ────────────────────────────────────────
const bilibiliParser: PlatformParser = {
  name: 'B站',
  key: 'bilibili',
  patterns: [
    /bilibili\.com/i,
    /b23\.tv/i,
  ],
  parse: async (url: string): Promise<ParseResult> => {
    const realUrl = await followRedirect(url, DESKTOP_HEADERS);
    
    // 提取 BV 号
    const bvMatch = realUrl.match(/\/(BV[a-zA-Z0-9]+)/);
    if (!bvMatch) throw new Error('无法识别B站视频BV号');
    const bvid = bvMatch[1];

    // 使用 B站 Web API
    const apiUrl = `https://api.bilibili.com/x/web-interface/view?bvid=${bvid}`;
    const resp = await fetch(apiUrl, {
      headers: DESKTOP_HEADERS,
      signal: AbortSignal.timeout(10000),
    });

    const json = await resp.json();
    const data = json?.data;
    if (!data) throw new Error('B站视频信息获取失败');

    // B站视频需要额外获取播放地址
    const cid = data.cid;
    const playApiUrl = `https://api.bilibili.com/x/player/playurl?bvid=${bvid}&cid=${cid}&qn=80&fnver=0&fnval=16`;
    const playResp = await fetch(playApiUrl, {
      headers: DESKTOP_HEADERS,
      signal: AbortSignal.timeout(10000),
    });
    const playJson = await playResp.json();

    // 提取视频地址
    const videoUrl = playJson?.data?.durl?.[0]?.url 
      || playJson?.data?.dash?.video?.[0]?.baseUrl 
      || '';
    
    if (!videoUrl) throw new Error('B站视频地址获取失败');

    return {
      title: data.title || '未知标题',
      author: data.owner?.name || '未知作者',
      platform: 'bilibili',
      cover: data.pic || '',
      videoUrl,
      audioUrl: playJson?.data?.dash?.audio?.[0]?.baseUrl || undefined,
    };
  },
};

// ─── 微博 ────────────────────────────────────────
const weiboParser: PlatformParser = {
  name: '微博',
  key: 'weibo',
  patterns: [
    /weibo\.com/i,
    /weibo\.cn/i,
    /t\.cn/i,
  ],
  parse: async (url: string): Promise<ParseResult> => {
    const realUrl = await followRedirect(url, DESKTOP_HEADERS);

    // 提取微博 ID
    const idMatch = realUrl.match(/\/(\d+)\/([a-zA-Z0-9]+)/);
    if (!idMatch) throw new Error('无法识别微博ID');
    const mblogId = idMatch[2];

    const html = await fetchHtml(realUrl, MOBILE_HEADERS);

    // 从页面提取视频源
    const videoMatch = html.match(/video_src['"]\s*:\s*['"]([^'"]+)['"]/);
    const videoSrc = html.match(/<video[^>]+src=['"]([^'"]+)['"]/);
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/);
    
    const videoUrl = videoMatch?.[1]?.replace(/\\u002F/g, '/') 
      || videoSrc?.[1] 
      || '';

    if (!videoUrl) throw new Error('微博视频解析失败，可能不是视频内容');

    return {
      title: titleMatch?.[1]?.replace(/ - 微博.*/, '') || '未知标题',
      author: '未知作者',
      platform: 'weibo',
      cover: '',
      videoUrl,
    };
  },
};

// ─── 皮皮虾 ────────────────────────────────────────
const pipixParser: PlatformParser = {
  name: '皮皮虾',
  key: 'pipix',
  patterns: [
    /pipix\.com/i,
    /pipixia\.com/i,
  ],
  parse: async (url: string): Promise<ParseResult> => {
    const realUrl = await followRedirect(url);
    
    // 提取 item ID
    const idMatch = realUrl.match(/\/item\/(\d+)/);
    if (!idMatch) throw new Error('无法识别皮皮虾视频ID');
    const itemId = idMatch[1];

    const apiUrl = `https://is.snssdk.com/neptune/service/v2/content/pipi/detail?id=${itemId}`;
    const resp = await fetch(apiUrl, {
      headers: MOBILE_HEADERS,
      signal: AbortSignal.timeout(10000),
    });

    const json = await resp.json();
    const data = json?.data?.data?.item;
    if (!data) throw new Error('皮皮虾视频信息获取失败');

    const videoUrl = data.video?.video_high?.url_list?.[0]?.url
      || data.video?.video_low?.url_list?.[0]?.url
      || data.video?.origin_video_download?.url_list?.[0]?.url
      || '';

    if (!videoUrl) throw new Error('皮皮虾视频地址获取失败');

    return {
      title: data.content || '未知标题',
      author: data.author?.name || '未知作者',
      platform: 'pipix',
      cover: data.video?.cover?.url_list?.[0]?.url || '',
      videoUrl,
    };
  },
};

// ─── 解析器注册 ──────────────────────────────────
const ALL_PARSERS: PlatformParser[] = [
  douyinParser,
  kuaishouParser,
  xiaohongshuParser,
  bilibiliParser,
  weiboParser,
  pipixParser,
];

/**
 * 根据链接自动识别平台
 */
export function identifyPlatform(url: string): PlatformParser | null {
  for (const parser of ALL_PARSERS) {
    for (const pattern of parser.patterns) {
      if (pattern.test(url)) return parser;
    }
  }
  return null;
}

/**
 * 解析视频链接
 */
export async function parseVideoUrl(url: string): Promise<ParseResult> {
  const parser = identifyPlatform(url);
  if (!parser) {
    throw new Error('暂不支持该平台，当前支持：抖音、快手、小红书、B站、微博、皮皮虾');
  }

  return parser.parse(url);
}

/**
 * 获取所有支持的平台列表
 */
export function getSupportedPlatforms(): Array<{ name: string; key: string }> {
  return ALL_PARSERS.map((p) => ({ name: p.name, key: p.key }));
}
