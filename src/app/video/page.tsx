'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/use-auth';
import { authFetch } from '@/lib/auth-fetch';
import {
  ArrowLeft,
  Search,
  Download,
  Loader2,
  Film,
  AlertCircle,
  Music,
  LogIn,
  Trash2,
  Settings,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface VideoInfo {
  title: string;
  author: string;
  platform: string;
  cover: string;
  videoUrl: string;
  audioUrl?: string;
  _cacheKey?: string;
}

interface HistoryItem {
  id: string;
  original_url: string;
  title: string | null;
  author: string | null;
  platform: string | null;
  cover: string | null;
  video_url: string | null;
  audio_url: string | null;
  created_at: string;
}

const PLATFORM_NAMES: Record<string, string> = {
  douyin: '抖音',
  kuaishou: '快手',
  xiaohongshu: '小红书',
  bilibili: 'B站',
  weibo: '微博',
  pipix: '皮皮虾',
  jimeng: '即梦',
  wechat: '微信视频号',
};

export default function VideoPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [url, setUrl] = useState('');
  const [parsing, setParsing] = useState(false);
  const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [jimengCookie, setJimengCookie] = useState('');
  const [jimengConfigOpen, setJimengConfigOpen] = useState(false);
  const [savingJimeng, setSavingJimeng] = useState(false);

  // 加载即梦配置
  const loadJimengConfig = useCallback(async () => {
    try {
      const resp = await authFetch('/api/video/jimeng-config');
      if (resp.ok) {
        const result = await resp.json();
        if (result.success && result.data) {
          setJimengCookie(result.data.cookie || '');
        }
      }
    } catch {
      // 静默失败
    }
  }, []);

  // 保存即梦配置
  const saveJimengConfig = async () => {
    setSavingJimeng(true);
    try {
      const resp = await authFetch('/api/video/jimeng-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cookie: jimengCookie.trim() }),
      });
      const result = await resp.json();
      if (result.success) {
        setJimengConfigOpen(false);
      } else {
        alert(result.error || '保存失败');
      }
    } catch {
      alert('保存失败，请重试');
    } finally {
      setSavingJimeng(false);
    }
  };

  // 加载历史记录
  const loadHistory = useCallback(async () => {
    try {
      const resp = await authFetch('/api/video/parse');
      if (resp.ok) {
        const result = await resp.json();
        if (result.success && result.data) {
          setHistory(result.data);
        }
      }
    } catch {
      // 静默失败
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      loadHistory();
      loadJimengConfig();
    }
  }, [isAuthenticated, loadHistory, loadJimengConfig]);

  // 解析链接
  const handleParse = useCallback(async () => {
    if (!url.trim()) return;

    setParsing(true);
    setError(null);
    setVideoInfo(null);

    try {
      const resp = await authFetch('/api/video/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      });

      // 先检查响应是否为空或非 JSON
      const text = await resp.text();
      if (!text || text.trim().length === 0) {
        setError('服务器返回空响应，请稍后重试');
        return;
      }

      let result: { success?: boolean; data?: VideoInfo; error?: string };
      try {
        result = JSON.parse(text);
      } catch {
        setError('服务器响应异常，请稍后重试');
        return;
      }

      if (!result.success || !result.data) {
        setError(result.error || '解析失败');
        return;
      }

      setVideoInfo(result.data);

      // 重新加载历史记录（后端已保存）
      loadHistory();
    } catch {
      setError('网络请求失败，请稍后重试');
    } finally {
      setParsing(false);
    }
  }, [url, loadHistory]);

  // 获取代理URL（优先使用缓存，同时带上videoUrl作为fallback）
  const getProxyUrl = useCallback((mode: 'preview' | 'download') => {
    if (!videoInfo) return '';
    const cacheKey = (videoInfo as VideoInfo & { _cacheKey?: string })._cacheKey;
    let url = `/api/video/download?mode=${mode}`;
    if (cacheKey) {
      url += `&cacheKey=${encodeURIComponent(cacheKey)}`;
    }
    // 始终带上videoUrl作为fallback
    if (videoInfo.videoUrl) {
      url += `&url=${encodeURIComponent(videoInfo.videoUrl)}`;
    }
    return url;
  }, [videoInfo]);

  // 下载视频（使用和视频播放器相同的预览 URL，通过 <a download> 触发浏览器原生下载）
  const handleDownload = useCallback((videoUrl: string, title: string, type: 'video' | 'audio' = 'video') => {
    if (!videoInfo) return;
    // 使用预览 URL（和视频播放器 src 一致，已验证可访问），加 download 属性触发下载
    const downloadUrl = getProxyUrl('preview');
    if (!downloadUrl) return;
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `${title.replace(/[^\u4e00-\u9fa5a-zA-Z0-9_-]/g, '_')}${type === 'audio' ? '.mp3' : '.mp4'}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [videoInfo, getProxyUrl]);

  // 从历史记录加载
  const loadFromHistory = useCallback((item: HistoryItem) => {
    setVideoInfo({
      title: item.title || '',
      author: item.author || '',
      platform: item.platform || '',
      cover: item.cover || '',
      videoUrl: item.video_url || '',
      audioUrl: item.audio_url || undefined,
    });
    setUrl(item.original_url);
    setError(null);
  }, []);

  // 删除历史记录
  const deleteHistory = useCallback(async (id: string) => {
    try {
      await authFetch(`/api/video/history/${id}`, { method: 'DELETE' });
      setHistory((prev) => prev.filter((h) => h.id !== id));
    } catch {
      // 静默失败
    }
  }, []);

  // 未登录时显示登录提示
  if (!authLoading && !isAuthenticated) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b bg-background px-6 py-3 flex items-center gap-4 sticky top-0 z-10">
          <Button variant="ghost" size="sm" onClick={() => router.push('/')} className="gap-1">
            <ArrowLeft className="w-4 h-4" />
            返回工作台
          </Button>
          <h1 className="text-lg font-semibold flex items-center gap-2">
            <Film className="w-5 h-5" />
            视频去水印
          </h1>
        </header>
        <div className="flex flex-col items-center justify-center py-24 space-y-4">
          <LogIn className="w-12 h-12 text-muted-foreground" />
          <h2 className="text-xl font-semibold">请先登录</h2>
          <p className="text-muted-foreground text-sm">视频去水印功能需要登录后才能使用</p>
          <Button onClick={() => router.push('/?login=true')}>前往登录</Button>
        </div>
      </div>
    );
  }

  // 正在检查登录状态
  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* 顶部导航 */}
      <header className="border-b bg-background px-6 py-3 flex items-center gap-4 sticky top-0 z-10">
        <Button variant="ghost" size="sm" onClick={() => router.push('/')} className="gap-1">
          <ArrowLeft className="w-4 h-4" />
          返回工作台
        </Button>
        <h1 className="text-lg font-semibold flex items-center gap-2">
          <Film className="w-5 h-5" />
          视频去水印
        </h1>
        <div className="ml-auto">
          <Dialog open={jimengConfigOpen} onOpenChange={setJimengConfigOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
                <Settings className="w-4 h-4" />
                即梦配置
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>即梦 Cookie 配置</DialogTitle>
                <DialogDescription className="space-y-2 text-left">
                  <div>即梦视频解析需要登录态的 Cookie 才能获取视频信息。请按以下步骤获取：</div>
                  <ol className="list-decimal list-inside space-y-1 text-sm">
                    <li>在电脑浏览器中打开 <code className="bg-muted px-1 rounded text-xs">jimeng.jianying.com</code> 并登录</li>
                    <li>按 <kbd className="bg-muted px-1.5 py-0.5 rounded text-xs">F12</kbd> 打开开发者工具</li>
                    <li>切换到 <b>网络(Network)</b> 标签，刷新页面</li>
                    <li>点击任意一个请求，在请求头中找到 <code className="bg-muted px-1 rounded text-xs">Cookie</code></li>
                    <li>复制 <b>整行 Cookie 值</b> 粘贴到下方</li>
                  </ol>
                  <p className="text-xs text-muted-foreground pt-1">
                    提示：也可以在 Application → Cookies 中逐个复制，用分号连接。但直接复制请求头中的 Cookie 最简单。
                  </p>
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 pt-2">
                <textarea
                  className="w-full min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-y font-mono"
                  placeholder="粘贴完整的 Cookie 字符串，如：sessionid=xxx; sid_tt=xxx; uid_tt=xxx; ..."
                  value={jimengCookie}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setJimengCookie(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Cookie 仅保存在您的账号中，不会分享给他人。如 Cookie 过期，重新获取替换即可。
                </p>
                <div className="flex justify-between gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={async () => {
                      try {
                        await authFetch('/api/video/jimeng-config', { method: 'DELETE' });
                        setJimengCookie('');
                      } catch { /* ignore */ }
                    }}
                  >
                    清除 Cookie
                  </Button>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setJimengConfigOpen(false)}>
                      取消
                    </Button>
                    <Button size="sm" onClick={saveJimengConfig} disabled={savingJimeng}>
                      {savingJimeng ? <Loader2 className="w-4 h-4 animate-spin" /> : '保存'}
                    </Button>
                  </div>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </header>

      <div className="max-w-3xl mx-auto p-6 space-y-6">
        {/* 输入区域 */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              粘贴视频链接
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                placeholder="粘贴分享内容或视频链接，支持：抖音、即梦、小红书、微信视频号、快手、B站、微博、皮皮虾"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleParse();
                }}
                className="flex-1"
              />
              <Button onClick={handleParse} disabled={parsing || !url.trim()}>
                {parsing ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Search className="w-4 h-4 mr-1" />}
                解析
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(PLATFORM_NAMES).map(([key, name]) => (
                <Badge key={key} variant="secondary" className="text-xs">
                  {name}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* 错误提示 */}
        {error && (
          <div className="flex items-start gap-2 p-4 border border-destructive/50 rounded-lg bg-destructive/5 text-sm text-destructive">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="whitespace-pre-line">{error}</div>
          </div>
        )}

        {/* 解析结果 */}
        {videoInfo && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">解析成功</CardTitle>
                <Badge>{PLATFORM_NAMES[videoInfo.platform] || videoInfo.platform}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* 视频预览 */}
              <div className="bg-black rounded-lg overflow-hidden aspect-video">
                <video
                  src={getProxyUrl('preview')}
                  controls
                  className="w-full h-full object-contain"
                  poster={videoInfo.cover || undefined}
                >
                  您的浏览器不支持视频播放
                </video>
              </div>

              {/* 视频信息 */}
              <div className="space-y-1 text-sm">
                <p className="font-medium">{videoInfo.title}</p>
                <p className="text-muted-foreground">作者: {videoInfo.author}</p>
              </div>

              {/* 下载按钮 */}
              <div className="flex gap-3">
                <Button
                  className="flex-1"
                  onClick={() => handleDownload(videoInfo.videoUrl, videoInfo.title)}
                >
                  <Download className="w-4 h-4 mr-2" />
                  下载无水印视频
                </Button>
                {videoInfo.audioUrl && (
                  <Button
                    variant="outline"
                    onClick={() => videoInfo.audioUrl && handleDownload(videoInfo.audioUrl, videoInfo.title, 'audio')}
                  >
                    <Music className="w-4 h-4 mr-2" />
                    下载音频
                  </Button>
                )}
              </div>

              <p className="text-xs text-muted-foreground">
                提示：视频直链有时效性，请尽快下载。如视频无法播放，请重新解析。
              </p>
            </CardContent>
          </Card>
        )}

        {/* 历史记录 */}
        {history.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">历史记录</CardTitle>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-muted-foreground"
                  onClick={async () => {
                    // 逐条删除
                    for (const item of history) {
                      try {
                        await authFetch(`/api/video/history/${item.id}`, { method: 'DELETE' });
                      } catch { /* ignore */ }
                    }
                    setHistory([]);
                  }}
                >
                  清空
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 group"
                  >
                    <Badge variant="secondary" className="text-xs shrink-0">
                      {PLATFORM_NAMES[item.platform || ''] || item.platform}
                    </Badge>
                    <button
                      className="flex-1 text-sm text-left truncate hover:text-primary"
                      onClick={() => loadFromHistory(item)}
                    >
                      {item.title || '未知视频'}
                    </button>
                    <span className="text-xs text-muted-foreground shrink-0">
                      {new Date(item.created_at).toLocaleTimeString('zh-CN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100 shrink-0"
                      onClick={() => deleteHistory(item.id)}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* 使用说明 */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">使用说明</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>1. 在抖音、即梦、小红书、微信视频号等平台找到视频，点击分享复制链接</p>
            <p>2. 将链接粘贴到上方输入框，点击解析</p>
            <p>3. 解析成功后即可预览和下载无水印视频</p>
            <div className="mt-3 pt-3 border-t text-xs">
              <p>本工具仅解析公开视频的原始地址，不修改视频内容。请尊重原创者权益，仅供个人学习使用。</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
