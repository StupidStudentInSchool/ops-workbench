'use client';

import { useState, useEffect, useCallback } from 'react';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { RefreshCw, Loader2, TrendingUp, TrendingDown, Clock, ArrowLeft, ArrowRight } from 'lucide-react';
import { authFetch } from '@/lib/auth-fetch';
import { cn } from '@/lib/utils';

interface RSSItem {
  title: string;
  link: string;
  description: string;
  pubDate: string;
  category: string;
  source: string;
  content: string; // 完整HTML内容
}

interface CategorizedRSS {
  [key: string]: RSSItem[];
}

interface MarketItem {
  key: string;
  name: string;
  type: string;
  value: string;
  change?: string;
  changePercent?: string;
  isUp?: boolean;
  unit?: string;
}

const typeConfig: Record<string, { label: string; color: string }> = {
  a股: { label: 'A股', color: 'bg-red-500/10 text-red-600' },
  us: { label: '美股', color: 'bg-blue-500/10 text-blue-600' },
  forex: { label: '外汇', color: 'bg-green-500/10 text-green-600' },
  metal: { label: '贵金属', color: 'bg-amber-500/10 text-amber-600' },
  energy: { label: '能源', color: 'bg-purple-500/10 text-purple-600' },
  commodity: { label: '大宗商品', color: 'bg-teal-500/10 text-teal-600' },
};

const categoryIcons: Record<string, string> = {
  'AI CLI工具': '🛠️',
  'AI Agents生态': '🤖',
  'OpenAI & Anthropic': '💼',
  'GitHub AI趋势': '📦',
  'HN社区动态': '🔥',
  'Product Hunt AI': '🚀',
  'ArXiv AI研究': '📄',
  'HF热门模型': '🧪',
  '技术社区AI': '💬',
};

export function HotFocus() {
  const [activeTab, setActiveTab] = useState('market');
  const [rssData, setRSSData] = useState<CategorizedRSS>({});
  const [rssLoading, setRSSLoading] = useState(false);
  const [rssLoaded, setRSSLoaded] = useState(false);
  const [rssUpdateTime, setRSSUpdateTime] = useState<string>('');

  const [marketData, setMarketData] = useState<MarketItem[]>([]);
  const [marketRefreshing, setMarketRefreshing] = useState(false);
  const [marketUpdateTime, setMarketUpdateTime] = useState<string>('');

  // 详情弹窗状态
  const [selectedItem, setSelectedItem] = useState<RSSItem | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailContent, setDetailContent] = useState<string>('');

  // 加载行情数据（不设置 loading 状态，直接显示）
  const loadMarketData = useCallback(async () => {
    setMarketRefreshing(true);
    try {
      const res = await authFetch('/api/market');
      const json = await res.json();
      if (json.data) {
        setMarketData(json.data);
        setMarketUpdateTime(json.updateTime || new Date().toISOString());
      }
    } catch (e) {
      console.error('Failed to load market data:', e);
    } finally {
      setMarketRefreshing(false);
    }
  }, []);

  // 加载RSS数据
  const loadRSSData = useCallback(async () => {
    if (rssLoading || rssLoaded) return; // 避免重复加载
    
    setRSSLoading(true);
    try {
      const res = await authFetch('/api/rss');
      const json = await res.json();
      if (json.success && json.data) {
        setRSSData(json.data);
        setRSSUpdateTime(json.updateTime);
        setRSSLoaded(true);
      }
    } catch (e) {
      console.error('Failed to load RSS data:', e);
    } finally {
      setRSSLoading(false);
    }
  }, [rssLoading, rssLoaded]);

  // 显示文章详情
  const showDetail = (item: RSSItem) => {
    setSelectedItem(item);
    setDetailOpen(true);
    setDetailContent(item.content || `<p>${item.description}</p>`);
  };

  // 初始加载行情数据
  useEffect(() => {
    loadMarketData();
  }, [loadMarketData]);

  // 后台预加载RSS数据
  useEffect(() => {
    loadRSSData();
  }, [loadRSSData]);

  // 切换到 RSS tab 时，如果还没加载则触发加载
  const handleTabChange = (value: string) => {
    setActiveTab(value);
    if (value === 'rss' && !rssLoaded) {
      loadRSSData();
    }
  };

  const formatTime = (isoString: string) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
  };

  // 按类型分组行情数据
  const groupedMarketData = marketData.reduce((acc, item) => {
    const type = item.type || 'other';
    if (!acc[type]) acc[type] = [];
    acc[type].push(item);
    return acc;
  }, {} as Record<string, MarketItem[]>);

  // 获取所有RSS项目的扁平列表（用于上一篇/下一篇导航）
  const allRssItems = Object.values(rssData).flat();

  // 上一篇/下一篇导航
  const navigateArticle = (direction: 'prev' | 'next') => {
    if (!selectedItem) return;
    const currentIndex = allRssItems.findIndex(item => item.link === selectedItem.link);
    if (currentIndex === -1) return;
    
    const newIndex = direction === 'prev' ? currentIndex - 1 : currentIndex + 1;
    if (newIndex >= 0 && newIndex < allRssItems.length) {
      showDetail(allRssItems[newIndex]);
    }
  };

  return (
    <div className="h-full flex flex-col p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {activeTab === 'market' && marketUpdateTime && (
            <span className="text-xs text-muted-foreground">
              {formatTime(marketUpdateTime)}
            </span>
          )}
          {activeTab === 'rss' && rssUpdateTime && (
            <span className="text-xs text-muted-foreground">
              {formatTime(rssUpdateTime)}
            </span>
          )}
          <button
            onClick={() => activeTab === 'market' ? loadMarketData() : loadRSSData()}
            disabled={activeTab === 'market' ? marketRefreshing : rssLoading}
            className="p-1 hover:bg-muted rounded transition-colors disabled:opacity-50"
            title="刷新数据"
          >
            <RefreshCw className={cn(
              'w-3.5 h-3.5 text-muted-foreground',
              (activeTab === 'market' ? marketRefreshing : rssLoading) && 'animate-spin'
            )} />
          </button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="h-full flex flex-col flex-1">
            <TabsList className="grid w-full grid-cols-2 mb-2">
              <TabsTrigger value="market" className="text-xs">行情数据</TabsTrigger>
              <TabsTrigger value="rss" className="text-xs">
                RSS 订阅
                {rssLoading && !rssLoaded && <Loader2 className="w-3 h-3 ml-1 animate-spin inline" />}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="rss" className="flex-1 overflow-y-auto mt-0 min-h-0">
              {rssLoading && !rssLoaded ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center">
                    <Loader2 className="w-5 h-5 animate-spin text-muted-foreground mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground">加载中...</p>
                  </div>
                </div>
              ) : rssLoaded && Object.keys(rssData).length > 0 ? (
                <div className="space-y-3">
                  {Object.entries(rssData).map(([category, items]) => (
                    items.length > 0 && (
                      <div key={category} className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span>{categoryIcons[category] || '📌'}</span>
                          <span className="text-sm font-medium">{category}</span>
                          <Badge variant="outline" className="text-[10px] px-1.5">
                            {items.length}
                          </Badge>
                        </div>
                        <div className="space-y-1.5">
                          {items.map((item, idx) => (
                            <button
                              key={idx}
                              onClick={() => showDetail(item)}
                              className="w-full text-left p-2 rounded-lg border border-border hover:border-primary/50 hover:bg-muted/50 transition-all group"
                            >
                              <div className="flex items-start gap-2">
                                <div className="flex-1 min-w-0">
                                  <h4 className="text-sm font-medium line-clamp-2 group-hover:text-primary transition-colors">
                                    {item.title}
                                  </h4>
                                  {item.description && (
                                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                      {item.description}
                                    </p>
                                  )}
                                  <div className="flex items-center gap-2 mt-1">
                                    <Clock className="w-3 h-3 text-muted-foreground" />
                                    <span className="text-[10px] text-muted-foreground">
                                      {formatDate(item.pubDate)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )
                  ))}
                </div>
              ) : (
                <div className="flex items-center justify-center py-8">
                  <p className="text-xs text-muted-foreground">暂无数据</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="market" className="flex-1 overflow-y-auto mt-0 min-h-0 space-y-3">
              {/* A股 */}
              {groupedMarketData['a股'] && groupedMarketData['a股'].length > 0 && (
                <MarketSection type="a股" items={groupedMarketData['a股']} columns={3} />
              )}

              {/* 美股 */}
              {groupedMarketData['us'] && groupedMarketData['us'].length > 0 && (
                <MarketSection type="us" items={groupedMarketData['us']} columns={3} />
              )}

              {/* 贵金属（美元计价） */}
              {groupedMarketData['metal'] && groupedMarketData['metal'].length > 0 && (
                <MarketSection type="metal" items={groupedMarketData['metal']} columns={3} showUnit />
              )}

              {/* 能源（美元计价） */}
              {groupedMarketData['energy'] && groupedMarketData['energy'].length > 0 && (
                <MarketSection type="energy" items={groupedMarketData['energy']} columns={2} showUnit />
              )}

              {/* 大宗商品 */}
              {groupedMarketData['commodity'] && groupedMarketData['commodity'].length > 0 && (
                <MarketSection type="commodity" items={groupedMarketData['commodity']} columns={2} showUnit />
              )}

              {/* 外汇 */}
              {groupedMarketData['forex'] && groupedMarketData['forex'].length > 0 && (
                <div className="space-y-2">
                  <Badge variant="outline" className={typeConfig['forex'].color}>
                    {typeConfig['forex'].label}
                  </Badge>
                  <div className="space-y-1">
                    {groupedMarketData['forex'].map((item) => (
                      <SimpleCard key={item.key} item={item} />
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>
          </Tabs>

      {/* 文章详情弹窗 - 全屏模式 */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent 
          className="!fixed !inset-0 !w-screen !h-screen !max-w-none !max-h-none !m-0 !translate-x-0 !translate-y-0 flex flex-col !rounded-none !p-0 overflow-hidden"
          style={{ top: 0, left: 0, right: 0, bottom: 0 }}
        >
          {/* 固定的头部 */}
          <DialogHeader className="flex-shrink-0 pb-6 border-b px-8 pt-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {selectedItem && categoryIcons[selectedItem.category] && (
                  <span className="text-2xl">{categoryIcons[selectedItem.category]}</span>
                )}
                <Badge variant="outline" className="text-sm px-3 py-1">
                  {selectedItem?.category}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigateArticle('prev')}
                  disabled={!selectedItem || allRssItems.findIndex(item => item.link === selectedItem.link) === 0}
                  className="h-9 px-3"
                >
                  <ArrowLeft className="w-4 h-4 mr-1" />
                  上一篇
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigateArticle('next')}
                  disabled={!selectedItem || allRssItems.findIndex(item => item.link === selectedItem.link) === allRssItems.length - 1}
                  className="h-9 px-3"
                >
                  下一篇
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </div>
            <DialogTitle className="text-2xl font-semibold mt-4">
              {selectedItem?.title}
            </DialogTitle>
            <DialogDescription className="flex items-center gap-3 mt-3 text-base">
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                {selectedItem && formatDate(selectedItem.pubDate)}
              </span>
              <span className="text-muted-foreground">•</span>
              <span className="text-base">{selectedItem?.source}</span>
              {selectedItem?.link && (
                <>
                  <span className="text-muted-foreground">•</span>
                  <a
                    href={selectedItem.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline text-base"
                  >
                    查看原文 ↗
                  </a>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          
          {/* 可滚动的内容区域 */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden py-8 px-8">
            <article 
              className="prose prose-neutral dark:prose-invert max-w-4xl mx-auto
                prose-headings:font-bold prose-headings:mt-10 prose-headings:mb-4 prose-headings:text-foreground
                prose-h1:text-3xl prose-h1:pb-3 prose-h1:border-b
                prose-h2:text-2xl prose-h2:mt-8
                prose-h3:text-xl prose-h3:mt-6
                prose-h4:text-lg
                prose-p:mb-6 prose-p:leading-8 prose-p:text-base prose-p:text-muted-foreground
                prose-a:text-primary prose-a:font-medium prose-a:underline prose-a:underline-offset-2 hover:prose-a:text-primary/80
                prose-strong:font-semibold prose-strong:text-foreground
                prose-em:italic
                prose-code:bg-muted prose-code:px-2 prose-code:py-0.5 prose-code:rounded-md prose-code:text-sm prose-code:font-mono prose-code:before:content-none prose-code:after:content-none
                prose-pre:bg-muted prose-pre:border prose-pre:border-border prose-pre:rounded-lg prose-pre:overflow-x-auto prose-pre:my-6 prose-pre:p-4
                prose-blockquote:border-l-4 prose-blockquote:border-primary prose-blockquote:bg-muted/30 prose-blockquote:py-4 prose-blockquote:px-6 prose-blockquote:my-6 prose-blockquote:not-italic prose-blockquote:rounded-r-lg
                prose-ul:my-6 prose-ul:list-disc prose-ul:pl-6
                prose-ol:my-6 prose-ol:list-decimal prose-ol:pl-6
                prose-li:my-2 prose-li:leading-7
                prose-table:border-collapse prose-table:w-full prose-table:my-6 prose-table:overflow-x-auto prose-table:rounded-lg prose-table:border prose-table:border-border
                prose-thead:bg-muted
                prose-th:border prose-th:border-border prose-th:bg-muted prose-th:px-4 prose-th:py-3 prose-th:text-left prose-th:font-semibold
                prose-td:border prose-td:border-border prose-td:px-4 prose-td:py-3
                prose-tr:hover:bg-muted/50
                prose-img:rounded-lg prose-img:max-w-full prose-img:my-6 prose-img:shadow-sm
                prose-figure:my-6
                prose-figcaption:text-sm prose-figcaption:text-muted-foreground prose-figcaption:text-center prose-figcaption:mt-2
                prose-hr:border-border prose-hr:my-8
                selection:bg-primary/20
              "
              dangerouslySetInnerHTML={{ __html: detailContent }}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// 行情区块组件
function MarketSection({ type, items, columns, showUnit }: { 
  type: string; 
  items: MarketItem[]; 
  columns: number;
  showUnit?: boolean;
}) {
  const config = typeConfig[type] || { label: type, color: 'bg-gray-500/10 text-gray-600' };
  
  return (
    <div className="space-y-2">
      <Badge variant="outline" className={config.color}>
        {config.label}
      </Badge>
      <div className={cn('grid gap-2', columns === 2 ? 'grid-cols-2' : 'grid-cols-3')}>
        {items.map((item) => (
          <MarketCard key={item.key} item={item} showUnit={showUnit} />
        ))}
      </div>
    </div>
  );
}

// 行情卡片组件
function MarketCard({ item, showUnit }: { item: MarketItem; showUnit?: boolean }) {
  const isPlaceholder = item.value === '--';
  
  return (
    <div className="p-2 rounded-lg border border-border bg-muted/30 space-y-0.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium truncate">{item.name}</span>
        {!isPlaceholder && item.isUp !== undefined && (
          item.isUp ? (
            <TrendingUp className="w-3 h-3 text-red-500 flex-shrink-0" />
          ) : (
            <TrendingDown className="w-3 h-3 text-green-500 flex-shrink-0" />
          )
        )}
      </div>
      <div className="flex items-baseline gap-1">
        <span
          className={cn(
            'font-bold tabular-nums text-sm',
            !isPlaceholder && item.isUp !== undefined && (item.isUp ? 'text-red-500' : 'text-green-500'),
            isPlaceholder && 'text-muted-foreground'
          )}
        >
          {item.value}
        </span>
        {showUnit && item.unit && (
          <span className="text-[10px] text-muted-foreground">{item.unit}</span>
        )}
      </div>
      {item.change && !isPlaceholder && item.change !== '--' && (
        <div
          className={cn(
            'flex items-center gap-1 text-xs tabular-nums',
            item.isUp ? 'text-red-500' : 'text-green-500'
          )}
        >
          <span>{item.change}</span>
          <span>({item.changePercent}%)</span>
        </div>
      )}
    </div>
  );
}

// 简单卡片（汇率等）
function SimpleCard({ item }: { item: MarketItem }) {
  return (
    <div className="p-2 rounded-lg border border-border bg-muted/30 flex items-center justify-between">
      <span className="text-xs font-medium">{item.name}</span>
      <span className="font-bold tabular-nums text-sm">{item.value}</span>
    </div>
  );
}
