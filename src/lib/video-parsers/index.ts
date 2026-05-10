// 视频解析器 - 各平台解析逻辑

export interface ParseResult {
  title: string;
  author: string;
  platform: string;
  cover: string;
  videoUrl: string;
  audioUrl?: string;
  _cacheKey?: string;
}

export interface PlatformParser {
  name: string;
  key: string;
  patterns: RegExp[];
  parse: (url: string, options?: ParseOptions) => Promise<ParseResult>;
}

// 解析选项（可选参数）
export interface ParseOptions {
  jimengCookie?: string; // 即梦完整 Cookie 字符串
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
      signal: AbortSignal.timeout(15000),
    });
    return resp.url;
  } catch {
    throw new Error('无法访问该链接，请检查链接是否正确或网络是否可用');
  }
}

// 获取页面 HTML
async function fetchHtml(url: string, headers?: Record<string, string>): Promise<string> {
  const resp = await fetch(url, {
    headers: headers || MOBILE_HEADERS,
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
  });
  if (!resp.ok) throw new Error(`页面请求失败 (${resp.status})，请稍后重试`);
  return resp.text();
}

// 安全解析 JSON，防止非 JSON 响应导致崩溃
async function safeJsonParse(resp: Response): Promise<unknown> {
  const text = await resp.text();
  if (!text || text.trim().length === 0) {
    throw new Error('服务器返回空响应，可能是网络限制或平台反爬');
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('平台返回了非预期格式的响应，可能接口已变更或被限制访问');
  }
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
    if (!idMatch) throw new Error('无法识别抖音视频ID，请确认链接是否正确');
    const videoId = idMatch[1];

    // 从抖音移动端分享页面提取 _ROUTER_DATA 中的视频信息
    const shareUrl = `https://www.iesdouyin.com/share/video/${videoId}/`;
    const html = await fetchHtml(shareUrl, MOBILE_HEADERS);

    // 提取 _ROUTER_DATA
    const routerMatch = html.match(/window\._ROUTER_DATA\s*=\s*([\s\S]+?)\s*<\/script>/);
    if (routerMatch) {
      try {
        const routerData = JSON.parse(routerMatch[1].replace(/undefined/g, 'null'));
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const videoPage = routerData?.loaderData?.['video_(id)/page'] as any;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const item = videoPage?.videoInfoRes?.item_list?.[0] as any;

        if (item) {
          // 提取无水印视频地址：playwm → play
          const playUrl: string = item.video?.play_addr?.url_list?.[0] || '';
          const videoUrl = playUrl.replace('playwm', 'play').replace(/&.*watermark.*/i, '');

          if (videoUrl) {
            return {
              title: (item.desc as string) || '未知标题',
              author: item.author?.nickname || '未知作者',
              platform: 'douyin',
              cover: item.video?.cover?.url_list?.[0] || '',
              videoUrl,
              audioUrl: item.music?.play_url?.uri || undefined,
            };
          }
        }
      } catch {
        // _ROUTER_DATA 解析失败，继续尝试其他方式
      }
    }

    // 备选：从 _SSR_DATA 提取
    const ssrMatch = html.match(/window\._SSR_DATA\s*=\s*([\s\S]+?)\s*<\/script>/);
    if (ssrMatch) {
      try {
        const ssrData = JSON.parse(ssrMatch[1].replace(/undefined/g, 'null'));
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const data = ssrData?.data as any;
        // 遍历查找 aweme_detail
        if (data) {
          for (const key of Object.keys(data)) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const detail = data[key]?.aweme_detail as any;
            if (detail) {
              const playUrl: string = detail.video?.play_addr?.url_list?.[0] || '';
              const videoUrl = playUrl.replace('playwm', 'play').replace(/&.*watermark.*/i, '');
              if (videoUrl) {
                return {
                  title: (detail.desc as string) || '未知标题',
                  author: detail.author?.nickname || '未知作者',
                  platform: 'douyin',
                  cover: detail.video?.cover?.url_list?.[0] || '',
                  videoUrl,
                  audioUrl: detail.music?.play_url?.uri || undefined,
                };
              }
            }
          }
        }
      } catch {
        // SSR_DATA 解析失败
      }
    }

    throw new Error('抖音视频解析失败，平台可能更新了页面结构，请稍后重试');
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
    
    if (!videoId) throw new Error('无法识别快手视频ID，请确认链接是否正确');

    // 获取页面 HTML 解析
    const html = await fetchHtml(realUrl);
    
    // 尝试从页面中提取视频数据
    const videoMatch = html.match(/"playUrl"\s*:\s*"([^"]+)"/);
    const titleMatch = html.match(/"caption"\s*:\s*"([^"]+)"/);
    const authorMatch = html.match(/"name"\s*:\s*"([^"]+)"/);
    const coverMatch = html.match(/"coverUrl"\s*:\s*"([^"]+)"/);

    if (!videoMatch) throw new Error('快手视频解析失败，可能页面结构已变更或被限制访问');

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
    const noteMatch = realUrl.match(/\/explore\/([a-zA-Z0-9]+)/) || realUrl.match(/\/discovery\/item\/([a-zA-Z0-9]+)/);
    const noteId = noteMatch?.[1];
    if (!noteId) throw new Error('无法识别小红书笔记ID，请确认链接是否正确');

    const html = await fetchHtml(realUrl, DESKTOP_HEADERS);
    
    // 小红书将数据嵌入 __INITIAL_STATE__ 中
    const stateMatch = html.match(/__INITIAL_STATE__\s*=\s*([\s\S]+?)\s*<\/script>/);
    if (!stateMatch) throw new Error('小红书页面数据提取失败，可能被限制访问');

    let state: Record<string, unknown>;
    try {
      // 小红书的 __INITIAL_STATE__ 可能包含 undefined 等非标准 JSON，需要预处理
      const jsonStr = stateMatch[1].replace(/undefined/g, 'null');
      state = JSON.parse(jsonStr);
    } catch {
      throw new Error('小红书页面数据解析失败，可能页面结构已变更');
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
    if (!bvMatch) throw new Error('无法识别B站视频BV号，请确认链接是否正确');
    const bvid = bvMatch[1];

    // 使用 B站 Web API
    const apiUrl = `https://api.bilibili.com/x/web-interface/view?bvid=${bvid}`;
    const resp = await fetch(apiUrl, {
      headers: DESKTOP_HEADERS,
      signal: AbortSignal.timeout(15000),
    });

    if (!resp.ok) throw new Error(`B站接口请求失败 (${resp.status})，请稍后重试`);

    const json = await safeJsonParse(resp) as Record<string, unknown>;
    const data = json?.data as Record<string, unknown> | undefined;
    if (!data) throw new Error('B站视频信息获取失败，可能接口被限制');

    // B站视频需要额外获取播放地址
    const cid = data.cid as number;
    const playApiUrl = `https://api.bilibili.com/x/player/playurl?bvid=${bvid}&cid=${cid}&qn=80&fnver=0&fnval=16`;
    const playResp = await fetch(playApiUrl, {
      headers: DESKTOP_HEADERS,
      signal: AbortSignal.timeout(15000),
    });

    const playJson = await safeJsonParse(playResp) as Record<string, unknown>;
    const playData = playJson?.data as Record<string, unknown> | undefined;

    // 提取视频地址
    const durl = playData?.durl as Array<Record<string, unknown>> | undefined;
    const dash = playData?.dash as Record<string, unknown> | undefined;
    const dashVideo = dash?.video as Array<Record<string, unknown>> | undefined;
    const dashAudio = dash?.audio as Array<Record<string, unknown>> | undefined;
    
    const videoUrl = durl?.[0]?.url as string
      || dashVideo?.[0]?.baseUrl as string
      || '';
    
    if (!videoUrl) throw new Error('B站视频地址获取失败');

    const owner = data.owner as Record<string, unknown> | undefined;

    return {
      title: (data.title as string) || '未知标题',
      author: (owner?.name as string) || '未知作者',
      platform: 'bilibili',
      cover: (data.pic as string) || '',
      videoUrl,
      audioUrl: dashAudio?.[0]?.baseUrl as string | undefined,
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
    if (!idMatch) throw new Error('无法识别微博ID，请确认链接是否正确');

    const html = await fetchHtml(realUrl, MOBILE_HEADERS);

    // 从页面提取视频源
    const videoMatch = html.match(/video_src['"]\s*:\s*['"]([^'"]+)['"]/);
    const videoSrc = html.match(/<video[^>]+src=['"]([^'"]+)['"]/);
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/);
    
    const videoUrl = videoMatch?.[1]?.replace(/\\u002F/g, '/') 
      || videoSrc?.[1] 
      || '';

    if (!videoUrl) throw new Error('微博视频解析失败，可能不是视频内容或被限制访问');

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
    if (!idMatch) throw new Error('无法识别皮皮虾视频ID，请确认链接是否正确');
    const itemId = idMatch[1];

    const apiUrl = `https://is.snssdk.com/neptune/service/v2/content/pipi/detail?id=${itemId}`;
    const resp = await fetch(apiUrl, {
      headers: MOBILE_HEADERS,
      signal: AbortSignal.timeout(15000),
    });

    if (!resp.ok) throw new Error(`皮皮虾接口请求失败 (${resp.status})，请稍后重试`);

    const json = await safeJsonParse(resp) as Record<string, unknown>;
    const dataObj = json?.data as Record<string, unknown> | undefined;
    const innerData = dataObj?.data as Record<string, unknown> | undefined;
    const data = innerData?.item as Record<string, unknown> | undefined;
    if (!data) throw new Error('皮皮虾视频信息获取失败');

    const videoObj = data.video as Record<string, unknown> | undefined;
    const videoHigh = videoObj?.video_high as Record<string, unknown> | undefined;
    const videoLow = videoObj?.video_low as Record<string, unknown> | undefined;
    const originVideo = videoObj?.origin_video_download as Record<string, unknown> | undefined;
    
    const getUrl = (obj: Record<string, unknown> | undefined) => {
      const list = obj?.url_list as Array<Record<string, unknown>> | undefined;
      return list?.[0]?.url as string | undefined;
    };

    const videoUrl = getUrl(videoHigh) || getUrl(videoLow) || getUrl(originVideo) || '';

    if (!videoUrl) throw new Error('皮皮虾视频地址获取失败');

    const authorObj = data.author as Record<string, unknown> | undefined;
    const coverObj = videoObj?.cover as Record<string, unknown> | undefined;

    return {
      title: (data.content as string) || '未知标题',
      author: (authorObj?.name as string) || '未知作者',
      platform: 'pipix',
      cover: getUrl(coverObj) || '',
      videoUrl,
    };
  },
};

// ─── 即梦 ────────────────────────────────────────
const jimengParser: PlatformParser = {
  name: '即梦',
  key: 'jimeng',
  patterns: [
    /jimeng\.jianying\.com/i,
    /jimeng\.com/i,
  ],
  parse: async (url: string, options?: ParseOptions): Promise<ParseResult> => {
    const rawCookie = options?.jimengCookie?.trim();

    // 即梦分享链接格式：https://jimeng.jianying.com/s/xxxxx?t=210
    // Step 1: 跟随短链重定向，获取 creation_id 和参数
    const realUrl = await followRedirect(url, DESKTOP_HEADERS);

    // 从重定向URL中提取id和itemType
    const urlObj = new URL(realUrl);
    const creationId = urlObj.searchParams.get('id') || '';
    const itemType = urlObj.searchParams.get('itemType') || '';
    const authorId = urlObj.searchParams.get('author_id') || '';

    if (!creationId) {
      throw new Error('无法从即梦分享链接中提取视频ID');
    }

    // 构建 Cookie header：智能识别用户粘贴的是纯 sessionid 值还是完整 cookie 字符串
    let cookieHeader = '';
    if (rawCookie) {
      if (rawCookie.includes('=')) {
        // 包含 "=" 说明是完整 cookie 字符串（如 "sessionid=xxx; sid_tt=xxx"）
        cookieHeader = rawCookie;
      } else {
        // 纯 sessionid 值，自动包装
        cookieHeader = `sessionid=${rawCookie}; sessionid_ss=${rawCookie}; sid_tt=${rawCookie}`;
      }
    }

    // Step 2: 使用 Cookie 调用 mget_item_info API（核心方案）
    if (cookieHeader) {
      try {
        const apiResp = await fetch('https://jimeng.jianying.com/mweb/v1/mget_item_info', {
          method: 'POST',
          headers: {
            ...DESKTOP_HEADERS,
            'Content-Type': 'application/json',
            'Referer': 'https://jimeng.jianying.com/',
            'Cookie': cookieHeader,
          },
          body: JSON.stringify({
            item_id_list: [creationId],
            image_info: true,
            pack_item_opt: true,
          }),
        });
        const apiData = await apiResp.json();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const items = (apiData?.data?.item_list || apiData?.data?.dto_list || apiData?.data?.list) as any[] | undefined;
        if (items && items.length > 0) {
          const item = items[0];
          const metadata = item.metadata || item;
          // 提取视频URL（优先无水印 → 有水印 → video_url）
          const videoUrl = metadata?.download_info?.origin_ending_url
            || metadata?.download_info?.watermark_ending_url
            || metadata?.video_url
            || metadata?.origin_video_url
            || item.video_url
            || '';
          if (videoUrl) {
            return {
              title: metadata.title || item.title || metadata.desc || item.desc || '即梦AI视频',
              author: metadata.author?.nickname || item.author?.nickname || authorId || '即梦用户',
              platform: 'jimeng',
              cover: metadata.cover_url || item.cover_url || metadata.poster_url || '',
              videoUrl: videoUrl.replace('playwm', 'play').replace(/&.*watermark.*/i, ''),
            };
          }
        }
      } catch {
        // 带 Cookie 的 API 调用失败，继续尝试其他方式
      }
    }

    // Step 3: 无 Cookie 时，尝试不带 Cookie 调用 mget_item_info（可能返回空）
    try {
      const apiResp = await fetch('https://jimeng.jianying.com/mweb/v1/mget_item_info', {
        method: 'POST',
        headers: {
          ...DESKTOP_HEADERS,
          'Content-Type': 'application/json',
          'Referer': 'https://jimeng.jianying.com/',
        },
        body: JSON.stringify({
          item_id_list: [creationId],
          image_info: true,
          pack_item_opt: true,
        }),
      });
      const apiData = await apiResp.json();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const items = (apiData?.data?.item_list || apiData?.data?.dto_list) as any[] | undefined;
      if (items && items.length > 0) {
        const item = items[0];
        const metadata = item.metadata || item;
        const videoUrl = metadata?.download_info?.origin_ending_url
          || metadata?.download_info?.watermark_ending_url
          || metadata?.video_url
          || metadata?.origin_video_url
          || item.video_url
          || '';
        if (videoUrl) {
          return {
            title: metadata.title || item.title || metadata.desc || item.desc || '即梦AI视频',
            author: metadata.author?.nickname || item.author?.nickname || authorId || '即梦用户',
            platform: 'jimeng',
            cover: metadata.cover_url || item.cover_url || metadata.poster_url || '',
            videoUrl: videoUrl.replace('playwm', 'play').replace(/&.*watermark.*/i, ''),
          };
        }
      }
    } catch {
      // API 调用失败，继续尝试其他方式
    }

    // Step 4: 尝试 get_item_info API（带 Cookie）
    if (cookieHeader) {
      try {
        const apiResp = await fetch('https://jimeng.jianying.com/mweb/v1/get_item_info', {
          method: 'POST',
          headers: {
            ...DESKTOP_HEADERS,
            'Content-Type': 'application/json',
            'Referer': 'https://jimeng.jianying.com/',
            'Cookie': cookieHeader,
          },
          body: JSON.stringify({
            published_item_id: creationId,
            image_info: true,
            pack_item_opt: true,
            item_not_find_detail: true,
          }),
        });
        const apiData = await apiResp.json();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const data = apiData?.data as any;
        if (data) {
          const metadata = data.metadata || data;
          const videoUrl = metadata?.download_info?.origin_ending_url
            || metadata?.download_info?.watermark_ending_url
            || metadata?.video_url
            || data.video_url || '';
          if (videoUrl) {
            return {
              title: metadata.title || data.title || metadata.desc || '即梦AI视频',
              author: metadata.author?.nickname || data.author?.nickname || '即梦用户',
              platform: 'jimeng',
              cover: metadata.cover_url || data.cover_url || '',
              videoUrl: videoUrl.replace('playwm', 'play').replace(/&.*watermark.*/i, ''),
            };
          }
        }
      } catch {
        // get_item_info API 调用失败
      }
    }

    // Step 5: 尝试抖音中转（即梦视频可能同步到抖音）
    if (creationId) {
      try {
        const douyinShareUrl = `https://www.iesdouyin.com/share/video/${creationId}/`;
        const html = await fetchHtml(douyinShareUrl, MOBILE_HEADERS);
        const routerMatch = html.match(/window\._ROUTER_DATA\s*=\s*([\s\S]+?)\s*<\/script>/);
        if (routerMatch) {
          const routerData = JSON.parse(routerMatch[1].replace(/undefined/g, 'null'));
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const loaderData = routerData?.loaderData as any;
          if (loaderData) {
            for (const key of Object.keys(loaderData)) {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const page = loaderData[key] as any;
              if (page?.videoInfoRes?.item_list?.[0]) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const item = page.videoInfoRes.item_list[0] as any;
                const playUrl: string = item.video?.play_addr?.url_list?.[0] || '';
                const videoUrl = playUrl.replace('playwm', 'play').replace(/&.*watermark.*/i, '');
                if (videoUrl) {
                  return {
                    title: (item.desc as string) || '即梦AI视频',
                    author: item.author?.nickname || '即梦用户',
                    platform: 'jimeng',
                    cover: item.video?.cover?.url_list?.[0] || '',
                    videoUrl,
                  };
                }
              }
            }
          }
        }
      } catch {
        // 抖音中转失败
      }
    }

    // 所有方式都失败了
    if (!rawCookie) {
      throw new Error(
        '即梦视频解析需要配置 Cookie\n' +
        '请点击"即梦设置"按钮，按提示获取并填入 Cookie\n\n' +
        '获取方法：\n' +
        '1. 在浏览器中登录即梦AI (jimeng.jianying.com)\n' +
        '2. 按 F12 打开开发者工具 → 网络(Network)标签\n' +
        '3. 刷新页面，点击任意请求\n' +
        '4. 在请求头中找到 Cookie，复制完整值\n' +
        '5. 粘贴到设置中'
      );
    }
    throw new Error(
      '即梦视频解析失败，可能原因：\n' +
      '1. Cookie 已过期，请重新获取\n' +
      `2. 视频(ID: ${creationId})不存在或为私有内容\n` +
      `3. 视频类型(${itemType || '未知'})暂不支持\n\n` +
      '建议：更新 Cookie 后重试，或在即梦App中直接下载'
    );
  },
};

// ─── 微信视频号 ────────────────────────────────────────
const wechatParser: PlatformParser = {
  name: '微信视频号',
  key: 'wechat',
  patterns: [
    /channels\.weixin\.qq\.com/i,
    /video\.qq\.com\/.*weixin/i,
    /finder\.video\.qq\.com/i,
    /weixin\.qq\.com\/.*channel/i,
  ],
  parse: async (url: string): Promise<ParseResult> => {
    // 微信视频号链接格式通常为：
    // https://channels.weixin.qq.com/xxxxx
    // 或从微信分享中获取的链接
    const realUrl = await followRedirect(url, DESKTOP_HEADERS);

    const html = await fetchHtml(realUrl, DESKTOP_HEADERS);

    // 尝试从页面的 JSON 数据中提取视频信息
    // 微信视频号页面通常将数据嵌入在 script 标签中
    const dataMatch = html.match(/window\.__INITIAL_STATE__\s*=\s*([\s\S]+?)\s*<\/script>/);
    if (dataMatch) {
      try {
        const stateData = JSON.parse(dataMatch[1].replace(/undefined/g, 'null'));
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const finderData = stateData?.finderDetailData as any || stateData?.data as any;
        if (finderData) {
          const videoUrl = finderData.videoUrl || finderData.video_url
            || finderData.playUrl || finderData.play_url
            || finderData.mediaUrl || finderData.media_url || '';
          if (videoUrl) {
            return {
              title: finderData.title || finderData.desc || '微信视频号',
              author: finderData.nickname || finderData.authorName || '微信用户',
              platform: 'wechat',
              cover: finderData.coverUrl || finderData.cover_url || finderData.posterUrl || '',
              videoUrl,
            };
          }
        }
        // 尝试从 objectInfo 中提取
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const objectInfo = stateData?.objectInfo as any || stateData?.feed?.[0] as any;
        if (objectInfo) {
          const videoUrl = objectInfo.videoUrl || objectInfo.video_url
            || objectInfo.media?.videoUrl || objectInfo.media?.video_url || '';
          if (videoUrl) {
            return {
              title: objectInfo.title || objectInfo.desc || '微信视频号',
              author: objectInfo.nickname || objectInfo.author?.nickname || '微信用户',
              platform: 'wechat',
              cover: objectInfo.coverUrl || objectInfo.cover_url || '',
              videoUrl,
            };
          }
        }
      } catch {
        // INITIAL_STATE 解析失败
      }
    }

    // 尝试从 window.__NEXT_DATA__ 提取
    const nextMatch = html.match(/__NEXT_DATA__\s*=\s*([\s\S]+?)\s*<\/script>/);
    if (nextMatch) {
      try {
        const nextData = JSON.parse(nextMatch[1].replace(/undefined/g, 'null'));
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const props = nextData?.props?.pageProps as any;
        if (props) {
          const videoUrl = props.videoUrl || props.video_url
            || props.detail?.videoUrl || props.detail?.video_url || '';
          if (videoUrl) {
            return {
              title: props.title || props.detail?.title || '微信视频号',
              author: props.nickname || props.detail?.nickname || '微信用户',
              platform: 'wechat',
              cover: props.coverUrl || props.detail?.coverUrl || '',
              videoUrl,
            };
          }
        }
      } catch {
        // __NEXT_DATA__ 解析失败
      }
    }

    // 尝试从 og:video meta 标签提取
    const ogVideoMatch = html.match(/property=["']og:video["']\s+content=["']([^"']+)["']/i)
      || html.match(/content=["']([^"']+)["']\s+property=["']og:video["']/i);
    if (ogVideoMatch) {
      const titleMatch = html.match(/property=["']og:title["']\s+content=["']([^"']+)["']/i);
      const coverMatch = html.match(/property=["']og:image["']\s+content=["']([^"']+)["']/i);
      return {
        title: titleMatch?.[1] || '微信视频号',
        author: '微信用户',
        platform: 'wechat',
        cover: coverMatch?.[1] || '',
        videoUrl: ogVideoMatch[1],
      };
    }

    // 尝试从页面 HTML 中直接提取视频源
    const videoTagMatch = html.match(/<video[^>]+src=["']([^"']+)["']/i);
    const videoSrcMatch = html.match(/src=["']([^"']*finder\.video\.qq\.com[^"']*)["']/i)
      || html.match(/src=["']([^"']*video\.qq\.com[^"']*\.mp4[^"']*)["']/i);
    const videoUrl = videoTagMatch?.[1] || videoSrcMatch?.[1] || '';

    if (videoUrl) {
      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/);
      return {
        title: titleMatch?.[1]?.replace(/ - 微信.*/, '') || '微信视频号',
        author: '微信用户',
        platform: 'wechat',
        cover: '',
        videoUrl,
      };
    }

    throw new Error('微信视频号解析失败。微信视频号有较强的反爬机制，建议尝试从微信中复制视频链接后再试，或使用浏览器开发者工具获取视频地址');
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
  jimengParser,
  wechatParser,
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
export async function parseVideoUrl(url: string, options?: ParseOptions): Promise<ParseResult> {
  const parser = identifyPlatform(url);
  if (!parser) {
    throw new Error('暂不支持该平台，当前支持：抖音、快手、小红书、B站、微博、皮皮虾、即梦、微信视频号');
  }

  return parser.parse(url, options);
}

/**
 * 获取所有支持的平台列表
 */
export function getSupportedPlatforms(): Array<{ name: string; key: string }> {
  return ALL_PARSERS.map((p) => ({ name: p.name, key: p.key }));
}
