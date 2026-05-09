'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Card } from '@/components/ui/card';
import { CardTitle } from '@/components/ui/card';
import { TodayGoals } from './today-goals';
import { QuickTools } from './quick-tools';
import { HotFocus } from './hot-focus';
import { PlanBoard } from './plan-board';
import { GripVertical, Calendar, Sparkles, Save, Edit3, LogIn, LogOut, User } from 'lucide-react';
import { authFetch } from '@/lib/auth-fetch';
import { useAuth } from '@/hooks/use-auth';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

interface WidgetPosition {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

// 默认布局配置（可导出供外部使用）
export const DEFAULT_POSITIONS: WidgetPosition[] = [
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
  isDraggable,
  children,
}: {
  position: WidgetPosition;
  onPositionChange: (id: string, x: number, y: number, width: number, height: number) => void;
  onBringToFront: (id: string) => void;
  isDraggable: boolean;
  children: React.ReactNode;
}) {
  const info = widgetInfo[position.id];
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; widgetX: number; widgetY: number } | null>(null);
  const resizeStartRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);

  // 开始拖拽
  const handleDragStart = (e: React.MouseEvent) => {
    if (!isDraggable) return;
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
    if (!isDraggable) return;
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
      {/* 标题栏 */}
      <div
        className={cn(
          "flex items-center gap-2 px-4 py-3 border-b bg-muted/30",
          isDraggable && "cursor-grab active:cursor-grabbing"
        )}
        onMouseDown={handleDragStart}
      >
        <GripVertical className={cn("w-4 h-4 text-muted-foreground/50", !isDraggable && "opacity-0")} />
        <span className="text-base">{info?.icon}</span>
        <CardTitle className="text-sm font-semibold flex-1 text-foreground">
          {info?.title}
        </CardTitle>
      </div>
      
      {/* 内容区域 */}
      <div className="flex-1 overflow-hidden">
        {children}
      </div>
      
      {/* 调整大小手柄 - 仅登录用户可调整 */}
      {isDraggable && (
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
      )}
    </Card>
  );
}

export function DashboardContent() {
  const [positions, setPositions] = useState<WidgetPosition[]>([]);
  const [mounted, setMounted] = useState(false);
  const [workbenchTitle, setWorkbenchTitle] = useState(DEFAULT_WORKBENCH_TITLE);
  const [isEditingLayout, setIsEditingLayout] = useState(false); // 是否在编辑默认布局模式
  const [savingDefault, setSavingDefault] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { isAuthenticated, isAdmin, authFetch, user, checkAuth } = useAuth();
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [showLoginDialog, setShowLoginDialog] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginName, setLoginName] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isRegisterMode, setIsRegisterMode] = useState(false);

  const handleLogin = async () => {
    setLoginLoading(true);
    setLoginError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const json = await res.json();
      if (json.success && json.token) {
        localStorage.setItem('auth_token', json.token);
        localStorage.setItem('auth_user', JSON.stringify(json.user));
        setShowLoginDialog(false);
        setLoginEmail('');
        setLoginPassword('');
        setLoginName('');
        checkAuth();
      } else {
        setLoginError(json.error || '登录失败');
      }
    } catch {
      setLoginError('网络错误，请重试');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegister = async () => {
    setLoginLoading(true);
    setLoginError('');
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword, name: loginName }),
      });
      const json = await res.json();
      if (json.success) {
        // 注册成功后自动登录
        const loginRes = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: loginEmail, password: loginPassword }),
        });
        const loginJson = await loginRes.json();
        if (loginJson.success && loginJson.token) {
          localStorage.setItem('auth_token', loginJson.token);
          localStorage.setItem('auth_user', JSON.stringify(loginJson.user));
          setShowLoginDialog(false);
          setLoginEmail('');
          setLoginPassword('');
          setLoginName('');
          checkAuth();
        } else {
          setLoginError('注册成功，请手动登录');
          setIsRegisterMode(false);
        }
      } else {
        setLoginError(json.error || '注册失败');
      }
    } catch {
      setLoginError('网络错误，请重试');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    checkAuth();
  };

  // 监听打开登录弹窗事件
  useEffect(() => {
    const handleOpenLogin = () => setShowLoginDialog(true);
    window.addEventListener('open-login-dialog', handleOpenLogin);
    return () => window.removeEventListener('open-login-dialog', handleOpenLogin);
  }, []);

  // 加载工作台配置
  useEffect(() => {
    const loadConfig = async () => {
      try {
        const res = await authFetch('/api/config?key=workbench_title');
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
      // 如果在编辑默认布局模式，加载当前默认布局用于编辑
      if (isEditingLayout) {
        // 尝试从数据库加载已保存的默认布局
        try {
          const configRes = await authFetch('/api/config?key=default_layout');
          const configJson = await configRes.json();
          if (configJson.data?.config_value && Array.isArray(configJson.data.config_value)) {
            setPositions(configJson.data.config_value);
            setMounted(true);
            return;
          }
        } catch (e) {
          console.error('加载已保存的默认布局失败:', e);
        }
        setPositions([...DEFAULT_POSITIONS]);
        setMounted(true);
        return;
      }

      // 如果已登录，优先加载用户自己的布局
      if (isAuthenticated) {
        try {
          const res = await authFetch('/api/layout');
          const json = await res.json();
          if (json.success && json.data && Array.isArray(json.data) && json.data.length > 0) {
            setPositions(json.data);
            setMounted(true);
            return;
          }
        } catch (e) {
          console.error('从数据库加载布局失败:', e);
        }
      }

      // 使用默认布局（先检查数据库中是否有保存的默认布局）
      try {
        const configRes = await authFetch('/api/config?key=default_layout');
        const configJson = await configRes.json();
        if (configJson.data?.config_value && Array.isArray(configJson.data.config_value)) {
          setPositions(configJson.data.config_value);
          setMounted(true);
          return;
        }
      } catch (e) {
        console.error('加载默认布局失败:', e);
      }
      setPositions([...DEFAULT_POSITIONS]);
      setMounted(true);
    };

    loadLayout();
  }, [isAuthenticated, authFetch, isEditingLayout]);

  // 保存布局（防抖，仅登录用户保存到数据库）
  useEffect(() => {
    if (!mounted || positions.length === 0 || !isAuthenticated) {
      return;
    }

    // 如果在编辑默认布局模式，不自动保存
    if (isEditingLayout) {
      return;
    }
    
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

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [positions, mounted, isAuthenticated, authFetch, isEditingLayout]);

  // 保存为默认布局（仅管理员可用）
  const handleSaveAsDefault = useCallback(async () => {
    if (!isAuthenticated) return;
    
    setSavingDefault(true);
    try {
      await authFetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'default_layout', value: positions }),
      });
      alert('默认布局已保存！');
      setIsEditingLayout(false);
    } catch (e) {
      console.error('保存默认布局失败:', e);
      alert('保存失败，请重试');
    } finally {
      setSavingDefault(false);
    }
  }, [positions, isAuthenticated, authFetch]);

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

  // 重置布局（仅登录用户可用）
  const handleReset = useCallback(async () => {
    if (!isAuthenticated) return;
    
    setPositions([...DEFAULT_POSITIONS]);
    try {
      await authFetch('/api/layout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ layoutData: DEFAULT_POSITIONS }),
      });
    } catch (e) {
      console.error('重置布局失败:', e);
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
            {isEditingLayout ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (confirm('取消编辑？当前修改将不会保存。')) {
                      setIsEditingLayout(false);
                    }
                  }}
                >
                  取消
                </Button>
                <Button
                  size="sm"
                  onClick={handleSaveAsDefault}
                  disabled={savingDefault}
                >
                  <Save className="w-4 h-4 mr-1" />
                  {savingDefault ? '保存中...' : '保存为默认布局'}
                </Button>
              </>
            ) : (
              <>
                {isAdmin && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setIsEditingLayout(true);
                    }}
                  >
                    <Edit3 className="w-4 h-4 mr-1" />
                    编辑默认布局
                  </Button>
                )}
                {isAdmin && (
                  <a
                    href="/admin"
                    className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity font-medium shadow-sm"
                  >
                    <Sparkles className="w-4 h-4" />
                    管理后台
                  </a>
                )}
                {isAuthenticated ? (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground flex items-center gap-1">
                      <User className="w-3.5 h-3.5" />
                      {user?.name || user?.email}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleLogout}
                    >
                      <LogOut className="w-4 h-4 mr-1" />
                      退出
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => setShowLoginDialog(true)}
                  >
                    <LogIn className="w-4 h-4 mr-1" />
                    登录
                  </Button>
                )}
              </>
            )}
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
            isDraggable={isAuthenticated || isEditingLayout}
          >
            {position.id === 'today-goals' && <TodayGoals />}
            {position.id === 'quick-tools' && <QuickTools />}
            {position.id === 'hot-focus' && <HotFocus />}
            {position.id === 'plan-board' && <PlanBoard />}
          </DraggableWidget>
        ))}
      </div>

      {/* 登录/注册弹窗 */}
      <Dialog open={showLoginDialog} onOpenChange={(open) => { setShowLoginDialog(open); if (!open) { setLoginError(''); setIsRegisterMode(false); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{isRegisterMode ? '注册账号' : '登录工作台'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            {loginError && (
              <div className="text-sm text-red-500 bg-red-50 dark:bg-red-950/20 p-2 rounded">
                {loginError}
              </div>
            )}
            {isRegisterMode && (
              <div className="space-y-2">
                <label className="text-sm font-medium">昵称</label>
                <Input
                  placeholder="请输入昵称"
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleRegister()}
                />
              </div>
            )}
            <div className="space-y-2">
              <label className="text-sm font-medium">邮箱</label>
              <Input
                type="email"
                placeholder="请输入邮箱"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (isRegisterMode ? handleRegister() : handleLogin())}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">密码</label>
              <Input
                type="password"
                placeholder="请输入密码"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (isRegisterMode ? handleRegister() : handleLogin())}
              />
            </div>
            <Button
              className="w-full"
              onClick={isRegisterMode ? handleRegister : handleLogin}
              disabled={loginLoading}
            >
              {loginLoading ? (isRegisterMode ? '注册中...' : '登录中...') : (isRegisterMode ? '注册' : '登录')}
            </Button>
            <div className="text-center text-sm text-muted-foreground">
              {isRegisterMode ? (
                <span>已有账号？ <button type="button" className="text-primary hover:underline" onClick={() => { setIsRegisterMode(false); setLoginError(''); }}>去登录</button></span>
              ) : (
                <span>还没有账号？ <button type="button" className="text-primary hover:underline" onClick={() => { setIsRegisterMode(true); setLoginError(''); }}>去注册</button></span>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
