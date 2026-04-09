'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, Sparkles, Brain, ChevronRight, ChevronDown, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MindMapNode {
  id: string;
  content: string;
  priority?: number;
  children?: MindMapNode[];
  related?: string[];
}

interface MindMapData {
  root: MindMapNode;
  insights: string[];
}

const priorityLabels: Record<number, string> = {
  0: '普通',
  1: '重要',
  2: '紧急',
};

const priorityColors: Record<number, string> = {
  0: 'bg-muted text-muted-foreground',
  1: 'bg-orange-100 text-orange-700',
  2: 'bg-red-100 text-red-700',
};

export function MindMap() {
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [mindMap, setMindMap] = useState<MindMapData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const lastTasksRef = useRef<string>('');

  // 加载思维导图数据
  const loadMindMap = useCallback(async (force: boolean = false) => {
    if (!force && generating) return;
    
    setLoading(true);
    setError(null);
    try {
      const today = new Date().toISOString().split('T')[0];
      
      // 并行获取待办和计划
      const [todosRes, plansRes] = await Promise.all([
        fetch('/api/todos'),
        fetch('/api/plans'),
      ]);
      
      const todosJson = await todosRes.json();
      const plansJson = await plansRes.json();
      
      // 获取今日待办
      const todos = (todosJson.data || [])
        .filter((t: any) => t.due_date === today)
        .map((t: any) => ({
          id: `todo-${t.id}`,
          content: t.content,
          priority: t.priority ?? 0,
        }));
      
      // 获取今日计划目标
      const plans = (plansJson.data || [])
        .filter((p: any) => p.is_goal && p.goal_date === today)
        .map((p: any) => ({
          id: `plan-${p.id}`,
          content: p.title,
          priority: p.level === 'week' ? 1 : p.level === 'month' ? 0 : 0,
        }));
      
      const allTasks = [...plans, ...todos];
      
      // 检查任务是否有变化
      const tasksKey = allTasks.map(t => t.id).sort().join(',');
      if (!force && tasksKey === lastTasksRef.current && mindMap) {
        setLoading(false);
        return;
      }
      lastTasksRef.current = tasksKey;
      
      if (allTasks.length < 2) {
        setError('请先添加至少2个任务，我会帮你分析它们之间的关联');
        setMindMap(null);
        return;
      }
      
      // 调用后端 API 生成思维导图
      const generateRes = await fetch('/api/mindmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tasks: allTasks }),
      });
      
      const generateJson = await generateRes.json();
      
      if (generateJson.error) {
        setError(generateJson.error);
        return;
      }
      
      setMindMap(generateJson.data);
      
      // 默认展开根节点
      setExpanded(new Set([generateJson.data.root.id]));
    } catch (e) {
      console.error('Failed to load mind map:', e);
      setError('加载失败，请重试');
    } finally {
      setLoading(false);
    }
  }, [generating]);

  // 初始加载
  useEffect(() => {
    loadMindMap(true);
  }, []);

  // 监听今日目标变化，自动刷新思维导图
  useEffect(() => {
    const handleTodoChange = () => {
      loadMindMap(true);
    };
    
    window.addEventListener('plan-data-changed', handleTodoChange);
    window.addEventListener('todo-updated', handleTodoChange);
    
    return () => {
      window.removeEventListener('plan-data-changed', handleTodoChange);
      window.removeEventListener('todo-updated', handleTodoChange);
    };
  }, [loadMindMap]);

  // 重新生成
  const regenerate = async () => {
    if (generating) return;
    setGenerating(true);
    await loadMindMap(true);
    setGenerating(false);
  };

  // 切换展开状态
  const toggleExpand = (id: string) => {
    const newExpanded = new Set(expanded);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpanded(newExpanded);
  };

  // 渲染思维导图节点
  const renderNode = (node: MindMapNode, level: number = 0) => {
    const hasChildren = node.children && node.children.length > 0;
    const isExpanded = expanded.has(node.id);
    
    return (
      <div key={node.id} className={cn('relative', level > 0 && 'ml-4 pl-3 border-l border-border')}>
        <div 
          className={cn(
            'flex items-center gap-2 py-1.5 px-2 rounded-md hover:bg-muted/50 transition-colors cursor-pointer',
            level === 0 && 'bg-primary/5 font-medium'
          )}
          onClick={() => hasChildren && toggleExpand(node.id)}
        >
          {hasChildren ? (
            isExpanded ? (
              <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            )
          ) : (
            <div className="w-4 flex-shrink-0" />
          )}
          <span className="flex-1 text-sm">{node.content}</span>
          {node.priority !== undefined && (
            <span className={cn(
              'text-xs px-1.5 py-0.5 rounded flex-shrink-0',
              priorityColors[node.priority]
            )}>
              {priorityLabels[node.priority]}
            </span>
          )}
        </div>
        {hasChildren && isExpanded && (
          <div className="mt-1">
            {node.children!.map(child => renderNode(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        <span className="ml-2 text-sm text-muted-foreground">正在分析任务关联...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-4 space-y-4">
        <Brain className="w-8 h-8 text-muted-foreground/50" />
        <p className="text-sm text-muted-foreground text-center">{error}</p>
        <Button 
          size="sm" 
          variant="outline" 
          onClick={() => loadMindMap(true)}
          disabled={generating}
          className="gap-2"
        >
          {generating && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          重新生成
        </Button>
      </div>
    );
  }

  if (!mindMap) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-4 space-y-4">
        <Brain className="w-8 h-8 text-muted-foreground/50" />
        <p className="text-sm text-muted-foreground text-center">
          点击按钮，让AI帮你分析任务之间的关联
        </p>
        <Button 
          size="sm" 
          onClick={() => loadMindMap(true)}
          disabled={generating}
          className="gap-2"
        >
          {generating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          生成思维导图
        </Button>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col p-3">
      {/* 头部 */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium">任务关联分析</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-xs gap-1"
          onClick={regenerate}
          disabled={generating}
        >
          {generating ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <RefreshCw className="w-3 h-3" />
          )}
          重新分析
        </Button>
      </div>

      {/* 思维导图内容 */}
      <div className="flex-1 overflow-y-auto">
        {renderNode(mindMap.root)}
      </div>

      {/* 洞察建议 */}
      {mindMap.insights && mindMap.insights.length > 0 && (
        <div className="mt-3 pt-3 border-t">
          <div className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            AI 建议
          </div>
          <div className="space-y-1">
            {mindMap.insights.map((insight, i) => (
              <div key={i} className="text-xs text-muted-foreground/80 bg-muted/30 p-2 rounded">
                {insight}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
