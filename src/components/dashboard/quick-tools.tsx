'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, Wrench, ExternalLink, ChevronDown, ChevronUp } from 'lucide-react';
import Link from 'next/link';
import { authFetch } from '@/lib/auth-fetch';

interface Tool {
  id: number;
  name: string;
  name_en: string;
  icon: string;
  url: string;
  description: string;
}

// 内置工具列表（站内功能）
const builtInTools: Tool[] = [
  {
    id: -1,
    name: '会议纪要',
    name_en: 'Meeting Assistant',
    icon: '🎙️',
    url: '/meeting',
    description: '录音转写与会议整理',
  },
  {
    id: -2,
    name: '文本对比',
    name_en: 'Text Diff',
    icon: '📝',
    url: '/diff',
    description: '快速识别文本差异',
  },
  {
    id: -3,
    name: 'JSON格式化',
    name_en: 'JSON Formatter',
    icon: '{ }',
    url: '/json',
    description: 'JSON格式化工具',
  },
  {
    id: -4,
    name: '常用合同',
    name_en: 'Contracts',
    icon: '📄',
    url: '/contracts',
    description: '常用合同管理',
  },
  {
    id: -5,
    name: '退休计划',
    name_en: 'FIRE Planner',
    icon: '🔥',
    url: '/fire',
    description: '提前退休目标计划器',
  },
  {
    id: -6,
    name: '视频去水印',
    name_en: 'Video Downloader',
    icon: '🎬',
    url: '/video',
    description: '解析下载无水印视频',
  },
  {
    id: -7,
    name: '思维发散',
    name_en: 'Mind Expand',
    icon: '🧠',
    url: '/mind-expand',
    description: '关键词联想发散工具',
  },
  {
    id: -8,
    name: '房产投资评估',
    name_en: 'Property Investment',
    icon: '🏠',
    url: '/property-investment',
    description: '房产投资收益计算器',
  },
];

// 工具卡片尺寸（固定）
const TOOL_ITEM_HEIGHT = 60; // 工具卡片固定高度
const TOOL_ITEM_GAP = 8; // 工具之间间距 8px
const ROW_HEIGHT = TOOL_ITEM_HEIGHT + TOOL_ITEM_GAP;
const HEADER_HEIGHT = 52; // CardHeader 高度
const PADDING = 16; // CardContent padding
const MORE_BUTTON_HEIGHT = 36; // "查看更多"按钮高度
const MIN_TOOLS = 2; // 最少显示的工具数量

export function QuickTools() {
  const [tools, setTools] = useState<Tool[]>([]);
  const [loading, setLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState(MIN_TOOLS);
  const [expanded, setExpanded] = useState(false); // 是否展开显示全部
  const containerRef = useRef<HTMLDivElement>(null);

  // 加载工具
  useEffect(() => {
    const loadTools = async () => {
      try {
        const res = await authFetch('/api/tools?active=true');
        const json = await res.json();
        setTools([...builtInTools, ...(json.data || [])]);
      } catch (e) {
        console.error('Failed to load tools:', e);
        setTools(builtInTools);
      } finally {
        setLoading(false);
      }
    };
    loadTools();
  }, []);

  // 根据容器高度计算可显示的工具数量
  const calculateVisibleCount = useCallback(() => {
    if (!containerRef.current) return MIN_TOOLS;
    
    const containerHeight = containerRef.current.clientHeight;
    // 可用高度 = 容器高度 - 头部 - 内边距
    let availableHeight = containerHeight - HEADER_HEIGHT - PADDING;
    
    // 如果有更多按钮，预留空间
    const totalTools = tools.length || 1;
    // 预估需要更多按钮
    const estimatedRows = Math.ceil(totalTools / 2);
    const estimatedHeight = estimatedRows * ROW_HEIGHT - TOOL_ITEM_GAP;
    const needsMoreButton = estimatedHeight > availableHeight;
    
    if (needsMoreButton) {
      availableHeight -= MORE_BUTTON_HEIGHT + TOOL_ITEM_GAP;
    }
    
    // 每行 2 个工具，计算可以显示多少行
    const rows = Math.max(1, Math.floor(availableHeight / ROW_HEIGHT));
    const count = rows * 2; // 每行 2 个
    
    // 至少显示 MIN_TOOLS 个
    return Math.max(MIN_TOOLS, count);
  }, [tools.length]);

  // 监听容器大小变化
  useEffect(() => {
    if (!containerRef.current || loading) return;
    
    const resizeObserver = new ResizeObserver(() => {
      if (!expanded) {
        // 只有未展开时才动态调整数量
        setVisibleCount(calculateVisibleCount());
      }
    });
    
    resizeObserver.observe(containerRef.current);
    
    // 初始计算
    setVisibleCount(calculateVisibleCount());
    
    return () => {
      resizeObserver.disconnect();
    };
  }, [calculateVisibleCount, loading, expanded]);

  // 总工具数
  const totalTools = tools.length;
  
  // 实际显示数量（展开时显示全部）
  const displayCount = expanded ? totalTools : Math.min(visibleCount, totalTools);
  const visibleTools = tools.slice(0, displayCount);
  const remainingCount = totalTools - displayCount;
  const hasMore = remainingCount > 0 || (totalTools > visibleCount && !expanded);

  // 切换展开/收起
  const toggleExpanded = () => {
    setExpanded(!expanded);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden p-3" ref={containerRef}>
      <div className="overflow-hidden flex flex-col flex-1">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : tools.length > 0 ? (
          <>
            <div className="grid grid-cols-2 gap-[8px] content-start">
              {visibleTools.map((tool) => {
                const isInternal = tool.url.startsWith('/');
                const ToolComponent = isInternal ? Link : 'a';
                const linkProps = isInternal 
                  ? { href: tool.url }
                  : { href: tool.url, target: '_blank', rel: 'noopener noreferrer' };
                
                return (
                  <ToolComponent
                    key={tool.id}
                    {...linkProps}
                    className="flex flex-col items-center justify-center gap-1 p-2.5 rounded-lg border border-border hover:border-primary/50 hover:bg-muted/50 transition-colors h-[60px]"
                    title={tool.description || tool.name}
                  >
                    <span className="text-lg leading-none">{tool.icon || '🔧'}</span>
                    <span className="text-xs font-medium text-center truncate w-full leading-tight">
                      {tool.name}
                    </span>
                  </ToolComponent>
                );
              })}
            </div>
            
            {/* 展开/收起按钮 */}
            {totalTools > visibleCount && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={toggleExpanded}
                className="w-full mt-2 text-muted-foreground text-xs h-8 flex-shrink-0 hover:text-foreground"
              >
                {expanded ? (
                  <>
                    收起
                    <ChevronUp className="w-3.5 h-3.5 ml-1" />
                  </>
                ) : (
                  <>
                    还有 {remainingCount} 个工具
                    <ChevronDown className="w-3.5 h-3.5 ml-1" />
                  </>
                )}
              </Button>
            )}
            
            {/* 展开后的外部链接按钮 */}
            {expanded && (
              <Link 
                href="/tools" 
                className="w-full mt-1 text-center text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                查看全部工具 <ExternalLink className="w-3 h-3 inline ml-0.5" />
              </Link>
            )}
          </>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <Wrench className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">暂无工具</p>
          </div>
        )}
        </div>
    </div>
  );
}
