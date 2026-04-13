'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Card } from '@/components/ui/card';
import { CardTitle } from '@/components/ui/card';
import { TodayGoals } from './today-goals';
import { QuickTools } from './quick-tools';
import { HotFocus } from './hot-focus';
import { PlanBoard } from './plan-board';
import { GripVertical, Calendar, Sparkles } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';

interface WidgetPosition {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

// 默认布局配置（自由位置）
const defaultPositions: WidgetPosition[] = [
  { id: 'today-goals', x: 20, y: 80, width: 320, height: 420, zIndex: 1 },
  { id: 'quick-tools', x: 360, y: 80, width: 300, height: 420, zIndex: 1 },
  { id: 'hot-focus', x: 680, y: 80, width: 400, height: 420, zIndex: 1 },
  { id: 'plan-board', x: 20, y: 520, width: 1060, height: 400, zIndex: 1 },
];

// 模块信息
const widgetInfo: Record<string, { title: string; icon: string }> = {
  'today-goals': { title: '今日目标', icon: '📋' },
  'quick-tools': { title: '快捷工具', icon: '⚡' },
  'hot-focus': { title: '热点关注', icon: '🔥' },
  'plan-board': { title: '计划看板', icon: '📅' },
};

// 默认工作台名称
const DEFAULT_WORKBENCH_TITLE = 'OPC 工作台';

// 网格吸附大小
const GRID_SIZE = 20;

// 吸附到网格
function snapToGrid(value: number, gridSize: number = GRID_SIZE): number {
  return Math.round(value / gridSize) * gridSize;
}

// 单个模块组件
function DraggableWidget({
  position,
  onPositionChange,
  onBringToFront,
  children,
}: {
  position: WidgetPosition;
  onPositionChange: (id: string, x: number, y: number, width: number, height: number) => void;
  onBringToFront: (id: string) => void;
  children: React.ReactNode;
}) {
  const info = widgetInfo[position.id];
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; widgetX: number; widgetY: number } | null>(null);
  const resizeStartRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);

  // 开始拖拽
  const handleDragStart = (e: React.MouseEvent) => {
    e.preventDefault();
    onBringToFront(position.id);
    
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      widgetX: position.x,
      widgetY: position.y,
    };
    setIsDragging(true);

    const handleMouseMove = (e: MouseEvent) => {
      if (!dragStartRef.current) return;
      
      const deltaX = e.clientX - dragStartRef.current.x;
      const deltaY = e.clientY - dragStartRef.current.y;
      
      const newX = snapToGrid(Math.max(0, dragStartRef.current.widgetX + deltaX));
      const newY = snapToGrid(Math.max(0, dragStartRef.current.widgetY + deltaY));
      
      onPositionChange(position.id, newX, newY, position.width, position.height);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      dragStartRef.current = null;
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  // 开始调整大小
  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onBringToFront(position.id);
    
    resizeStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      width: position.width,
      height: position.height,
    };
    setIsResizing(true);

    const handleMouseMove = (e: MouseEvent) => {
      if (!resizeStartRef.current) return;
      
      const deltaX = e.clientX - resizeStartRef.current.x;
      const deltaY = e.clientY - resizeStartRef.current.y;
      
      const minWidth = position.id === 'plan-board' ? 400 : 250;
      const minHeight = 200;
      
      const newWidth = snapToGrid(Math.max(minWidth, resizeStartRef.current.width + deltaX));
      const newHeight = snapToGrid(Math.max(minHeight, resizeStartRef.current.height + deltaY));
      
      onPositionChange(position.id, position.x, position.y, newWidth, newHeight);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      resizeStartRef.current = null;
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  return (
    <Card
      className="absolute flex flex-col overflow-hidden shadow-lg rounded-xl border-0"
      style={{
        left: position.x,
        top: position.y,
        width: position.width,
        height: position.height,
        zIndex: position.zIndex,
        cursor: isDragging ? 'grabbing' : 'default',
        userSelect: isDragging || isResizing ? 'none' : 'auto',
        background: 'var(--card)',
        boxShadow: isDragging 
          ? '0 25px 50px -12px rgba(0, 0, 0, 0.25)' 
          : '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
      }}
    >
      {/* 可拖拽的标题栏 - 温暖工作室风格 */}
      <div
        className="flex items-center gap-2 px-4 py-3 cursor-grab active:cursor-grabbing border-b bg-muted/30"
        onMouseDown={handleDragStart}
      >
        <GripVertical className="w-4 h-4 text-muted-foreground/50" />
        <span className="text-base">{info?.icon}</span>
        <CardTitle className="text-sm font-semibold flex-1 text-foreground">
          {info?.title}
        </CardTitle>
      </div>
      
      {/* 内容区域 */}
      <div className="flex-1 overflow-hidden">
        {children}
      </div>
      
      {/* 调整大小手柄 */}
      <div
        className="absolute bottom-0 right-0 w-5 h-5 cursor-se-resize p-0.5 hover:bg-muted/50 rounded-tl-sm transition-colors"
        onMouseDown={handleResizeStart}
      >
        <svg
          className="w-3 h-3 text-muted-foreground/40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M21 21H12M21 21V12M21 21L12 12" />
        </svg>
      </div>
    </Card>
  );
}

export function DashboardContent() {
  const [positions, setPositions] = useState<WidgetPosition[]>([]);
  const [mounted, setMounted] = useState(false);
  const [workbenchTitle, setWorkbenchTitle] = useState(DEFAULT_WORKBENCH_TITLE);
  const containerRef = useRef<HTMLDivElement>(null);
  const { isAuthenticated, authFetch } = useAuth();
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // 加载工作台配置
  useEffect(() => {
    const loadConfig = async () => {
      try {
        const res = await fetch('/api/config?key=workbench_title');
        const json = await res.json();
        if (json.data?.config_value) {
          setWorkbenchTitle(json.data.config_value);
        }
      } catch (e) {
        console.error('加载工作台配置失败:', e);
      }
    };
    loadConfig();
  }, []);

  // 初始化加载
  useEffect(() => {
    const loadLayout = async () => {
      // 如果已登录，优先从数据库加载
      if (isAuthenticated) {
        try {
          const res = await authFetch('/api/layout');
          const json = await res.json();
          if (json.success && json.data && Array.isArray(json.data) && json.data.length > 0) {
            setPositions(json.data);
            // 同时缓存到 localStorage
            localStorage.setItem('dashboard-positions', JSON.stringify(json.data));
            setMounted(true);
            return;
          }
        } catch (e) {
          console.error('从数据库加载布局失败:', e);
        }
      }

      // 未登录或数据库加载失败，从 localStorage 加载
      const saved = localStorage.getItem('dashboard-positions');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length === defaultPositions.length) {
            setPositions(parsed);
          } else {
            setPositions(defaultPositions);
          }
        } catch {
          setPositions(defaultPositions);
        }
      } else {
        setPositions(defaultPositions);
      }
      setMounted(true);
    };

    loadLayout();
  }, [isAuthenticated, authFetch]);

  // 保存布局（防抖，登录用户保存到数据库）
  useEffect(() => {
    if (mounted && positions.length > 0) {
      // 始终保存到 localStorage 作为本地缓存
      localStorage.setItem('dashboard-positions', JSON.stringify(positions));

      // 如果已登录，同时保存到数据库
      if (isAuthenticated) {
        // 使用防抖，避免频繁请求
        if (saveTimeoutRef.current) {
          clearTimeout(saveTimeoutRef.current);
        }
        saveTimeoutRef.current = setTimeout(async () => {
          try {
            await authFetch('/api/layout', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ layoutData: positions }),
            });
          } catch (e) {
            console.error('保存布局到数据库失败:', e);
          }
        }, 500);
      }
    }

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [positions, mounted, isAuthenticated, authFetch]);

  // 更新位置
  const handlePositionChange = useCallback((id: string, x: number, y: number, width: number, height: number) => {
    setPositions(prev => prev.map(p => 
      p.id === id ? { ...p, x, y, width, height } : p
    ));
  }, []);

  // 置顶
  const handleBringToFront = useCallback((id: string) => {
    setPositions(prev => {
      const maxZ = Math.max(...prev.map(p => p.zIndex));
      return prev.map(p => p.id === id ? { ...p, zIndex: maxZ + 1 } : p);
    });
  }, []);

  // 重置布局（保留函数但不暴露UI）
  const handleReset = useCallback(async () => {
    setPositions(defaultPositions);
    localStorage.removeItem('dashboard-positions');
    // 如果已登录，也清除数据库中的布局
    if (isAuthenticated) {
      try {
        await authFetch('/api/layout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ layoutData: defaultPositions }),
        });
      } catch (e) {
        console.error('重置布局失败:', e);
      }
    }
  }, [isAuthenticated, authFetch]);

  // 获取当前日期信息
  const today = new Date();
  const dateStr = today.toLocaleDateString('zh-CN', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric',
    weekday: 'long'
  });
  const hour = today.getHours();
  const greeting = hour < 12 ? '早上好' : hour < 18 ? '下午好' : '晚上好';

  // 加载骨架屏
  if (!mounted) {
    return (
      <div className="min-h-screen bg-background p-4">
        <div className="animate-pulse space-y-4">
          <div className="h-10 bg-muted rounded" />
          <div className="grid grid-cols-3 gap-4">
            <div className="h-80 bg-muted rounded" />
            <div className="h-80 bg-muted rounded" />
            <div className="h-80 bg-muted rounded" />
          </div>
          <div className="h-60 bg-muted rounded" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* 顶部工具栏 - 温暖工作室风格 */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur-md">
        <div className="container flex h-16 items-center justify-between px-6">
          {/* 左侧 Logo、头像和标题 */}
          <div className="flex items-center gap-3">
            {/* 默认头像 */}
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-studio-amber/20 to-studio-warm/20 border-2 border-studio-amber/30 flex items-center justify-center overflow-hidden">
                <svg className="w-6 h-6 text-studio-amber" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </div>
              <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full border-2 border-background"></div>
            </div>
            
            <div className="flex flex-col">
              <span className="text-lg font-semibold tracking-tight">{workbenchTitle}</span>
              <span className="text-xs text-muted-foreground -mt-0.5">{greeting}，欢迎回来</span>
            </div>
          </div>
          
          {/* 中间日期 */}
          <div className="hidden lg:flex items-center gap-2 px-4 py-1.5 rounded-full bg-muted/50 text-sm text-muted-foreground">
            <Calendar className="w-4 h-4" />
            <span>{dateStr}</span>
          </div>
          
          {/* 右侧操作 */}
          <div className="flex items-center gap-2 ml-auto">
            <a
              href="/admin"
              className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity font-medium shadow-sm"
            >
              <Sparkles className="w-4 h-4" />
              管理后台
            </a>
          </div>
        </div>
      </header>

      {/* 画布区域 */}
      <div 
        ref={containerRef}
        className="relative w-full overflow-auto"
        style={{ height: 'calc(100vh - 56px)' }}
      >
        {positions.map(position => (
          <DraggableWidget
            key={position.id}
            position={position}
            onPositionChange={handlePositionChange}
            onBringToFront={handleBringToFront}
          >
            {position.id === 'today-goals' && <TodayGoals />}
            {position.id === 'quick-tools' && <QuickTools />}
            {position.id === 'hot-focus' && <HotFocus />}
            {position.id === 'plan-board' && <PlanBoard />}
          </DraggableWidget>
        ))}
      </div>
    </div>
  );
}
