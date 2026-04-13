'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Plus, Trash2, Flag, Loader2, Target, ChevronDown, ChevronUp, ChevronRight, Clock, Calendar, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';

// 自定义事件：计划数据变更
const PLAN_CHANGED_EVENT = 'plan-data-changed';

interface Todo {
  id: number;
  content: string;
  priority: number;
  completed: boolean;
  due_date: string | null;
  source?: string; // 'todo' | 'plan'
  completed_at?: string | null; // 完成时间
}

interface Plan {
  id: number;
  title: string;
  level: string;
  status: string;
  is_goal: boolean;
  goal_date: string | null;
}

const priorityConfig = {
  0: { label: '普通', color: 'text-muted-foreground', bg: 'bg-muted' },
  1: { label: '重要', color: 'text-orange-500', bg: 'bg-orange-500/10' },
  2: { label: '紧急', color: 'text-red-500', bg: 'bg-red-500/10' },
};

const levelIcon: Record<string, string> = {
  year: '🎯',
  quarter: '📅',
  month: '📆',
  week: '📝',
};

// 格式化日期显示
function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  
  const dateOnly = date.toISOString().split('T')[0];
  const todayOnly = today.toISOString().split('T')[0];
  const yesterdayOnly = yesterday.toISOString().split('T')[0];
  
  if (dateOnly === todayOnly) return '今天';
  if (dateOnly === yesterdayOnly) return '昨天';
  
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

export function TodayGoals() {
  const [allTodos, setAllTodos] = useState<Todo[]>([]);
  const [planGoals, setPlanGoals] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTodo, setNewTodo] = useState('');
  const [adding, setAdding] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const { isAuthenticated, requireAuth } = useAuth();

  const loadData = useCallback(async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      // 并行加载所有待办和计划
      const [todosRes, plansRes] = await Promise.all([
        fetch('/api/todos'),
        fetch('/api/plans'),
      ]);
      
      const todosJson = await todosRes.json();
      const plansJson = await plansRes.json();
      
      // 获取今日的所有待办：今天及之前未完成的任务都显示
      const todayTodos = (todosJson.data || [])
        .filter((t: Todo) => {
          // 只显示未完成的任务
          if (t.completed) return false;
          // 显示今天或之前日期的任务
          if (t.due_date && t.due_date <= today) return true;
          return false;
        })
        .map((t: Todo) => ({ ...t, source: 'todo' as const }))
        .sort((a: Todo, b: Todo) => {
          // 按日期倒序（最新的在前）
          if (a.due_date !== b.due_date) {
            return (b.due_date || '').localeCompare(a.due_date || '');
          }
          // 同日期内按优先级排序
          return b.priority - a.priority;
        });
      
      // 过滤今日目标的计划：显示所有未完成的今日目标（goal_date <= today 且 status !== completed）
      const goalsData = (plansJson.data || [])
        .filter((p: Plan) => {
          // 是今日目标且未完成
          if (!p.is_goal) return false;
          if (p.status === 'completed') return false;
          // goal_date 为今天或之前的未完成任务都显示
          if (p.goal_date && p.goal_date <= today) return true;
          return false;
        })
        .map((p: Plan) => ({ ...p, source: 'plan' as const }));
      
      setAllTodos(todayTodos);
      setPlanGoals(goalsData);
    } catch (e) {
      console.error('Failed to load data:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // 监听计划数据变更事件
  useEffect(() => {
    const handlePlanChanged = () => {
      loadData();
    };
    
    window.addEventListener(PLAN_CHANGED_EVENT, handlePlanChanged);
    return () => {
      window.removeEventListener(PLAN_CHANGED_EVENT, handlePlanChanged);
    };
  }, [loadData]);

  const addTodo = async (priority: number = 0) => {
    if (!newTodo.trim()) return;
    
    if (!isAuthenticated) {
      requireAuth(() => {});
      return;
    }
    
    setAdding(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const res = await fetch('/api/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: newTodo.trim(),
          priority,
          due_date: today,
        }),
      });
      const json = await res.json();
      if (json.data) {
        setAllTodos([{ ...json.data, source: 'todo' }, ...allTodos]);
        setNewTodo('');
        setShowAdd(false);
      }
    } catch (e) {
      console.error('Failed to add todo:', e);
    } finally {
      setAdding(false);
    }
  };

  const toggleTodo = async (todo: Todo) => {
    if (!isAuthenticated) {
      requireAuth(() => {});
      return;
    }
    
    const newCompleted = !todo.completed;
    
    try {
      await fetch('/api/todos', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: todo.id, completed: newCompleted }),
      });
      
      // 重新加载数据
      loadData();
    } catch (e) {
      console.error('Failed to toggle todo:', e);
    }
  };

  const togglePlanGoal = async (plan: Plan) => {
    if (!isAuthenticated) {
      requireAuth(() => {});
      return;
    }
    
    const newStatus = plan.status === 'completed' ? 'in_progress' : 'completed';
    
    try {
      await fetch('/api/plans', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: plan.id,
          status: newStatus,
          progress: newStatus === 'completed' ? 100 : 0,
        }),
      });
      // 重新加载数据
      loadData();
      // 通知计划看板刷新
      window.dispatchEvent(new CustomEvent(PLAN_CHANGED_EVENT));
    } catch (e) {
      console.error('Failed to toggle plan:', e);
    }
  };

  const deleteTodo = async (id: number) => {
    if (!isAuthenticated) {
      requireAuth(() => {});
      return;
    }
    
    try {
      await fetch(`/api/todos?id=${id}`, { method: 'DELETE' });
      setAllTodos(allTodos.filter(t => t.id !== id));
    } catch (e) {
      console.error('Failed to delete todo:', e);
    }
  };

  // 统计
  const todayCompleted = allTodos.filter(t => t.completed && t.source === 'todo').length;
  const todayTotal = allTodos.filter(t => t.source === 'todo').length;
  const todayPending = todayTotal - todayCompleted;
  
  // 计算今日计划
  const planCompleted = planGoals.filter(p => p.status === 'completed').length;
  const planTotal = planGoals.length;

  return (
    <div className="h-full flex flex-col p-3">
      {/* 进度统计 */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {todayPending > 0 ? (
            <span>{todayPending} 个待办</span>
          ) : todayTotal > 0 ? (
            <span className="text-green-600">已完成</span>
          ) : (
            <span>暂无目标</span>
          )}
          {todayTotal > 0 && (
            <span className="text-xs text-muted-foreground">
              ({todayCompleted}/{todayTotal})
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="h-6 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setShowHistory(!showHistory)}
          >
            <Clock className="w-3 h-3 mr-1" />
            历史
            {showHistory ? <ChevronUp className="w-3 h-3 ml-1" /> : <ChevronDown className="w-3 h-3 ml-1" />}
          </Button>
        </div>
      </div>
      
      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* 待办列表 */}
          <div className="flex-1 overflow-y-auto space-y-1 min-h-0">
            {/* 计划看板同步的目标 */}
            {planGoals.map((plan) => (
              <div
                key={`plan-${plan.id}`}
                className="group flex items-center gap-2 p-2 rounded-lg hover:bg-muted/50 transition-colors border-l-2 border-primary/30"
              >
                <Checkbox
                  checked={plan.status === 'completed'}
                  onCheckedChange={() => togglePlanGoal(plan)}
                  className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                />
                <Target className="w-3.5 h-3.5 flex-shrink-0 text-primary" />
                <span className="text-xs text-muted-foreground">
                  {levelIcon[plan.level] || '📝'}
                </span>
                <span className={cn(
                  "flex-1 text-sm truncate",
                  plan.status === 'completed' && "line-through text-muted-foreground"
                )}>
                  {plan.title}
                </span>
                <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                  计划
                </span>
              </div>
            ))}
            
            {/* 普通待办 */}
            {allTodos.filter(t => t.source === 'todo').map((todo) => (
              <div
                key={`todo-${todo.id}`}
                className="group flex items-center gap-2 p-2 rounded-lg hover:bg-muted/50 transition-colors"
              >
                <Checkbox
                  checked={todo.completed}
                  onCheckedChange={() => toggleTodo(todo)}
                  className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                />
                <Flag className={cn(
                  'w-3.5 h-3.5 flex-shrink-0',
                  priorityConfig[todo.priority as keyof typeof priorityConfig]?.color,
                  todo.completed && "opacity-40"
                )} />
                <span className={cn(
                  "flex-1 text-sm truncate",
                  todo.completed && "line-through text-muted-foreground/60"
                )}>
                  {todo.content}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-6 h-6 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => deleteTodo(todo.id)}
                >
                  <Trash2 className="w-3.5 h-3.5 text-muted-foreground hover:text-destructive" />
                </Button>
              </div>
            ))}
            
            {todayTotal === 0 && planTotal === 0 && !showAdd && (
              <p className="text-center text-sm text-muted-foreground py-4">
                暂无目标，点击下方添加
              </p>
            )}
          </div>

          {/* 历史记录区域 */}
          {showHistory && (
            <HistorySection onRestore={loadData} />
          )}

          {/* 添加新目标 */}
          <div className="flex-shrink-0">
            {showAdd ? (
              <div className="space-y-2 pt-2 border-t">
                <Input
                  value={newTodo}
                  onChange={(e) => setNewTodo(e.target.value)}
                  placeholder="输入目标内容..."
                  className="text-sm"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addTodo(0);
                    if (e.key === 'Escape') {
                      setShowAdd(false);
                      setNewTodo('');
                    }
                  }}
                />
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => addTodo(0)} disabled={adding}>
                    普通
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => addTodo(1)} disabled={adding}>
                    🟠 重要
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => addTodo(2)} disabled={adding}>
                    🔴 紧急
                  </Button>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    className="ml-auto"
                    onClick={() => {
                      setShowAdd(false);
                      setNewTodo('');
                    }}
                  >
                    取消
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="w-full text-muted-foreground mt-2"
                onClick={() => setShowAdd(true)}
              >
                <Plus className="w-4 h-4 mr-1" />
                添加目标
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// 历史记录子组件
function HistorySection({ onRestore }: { onRestore: () => void }) {
  const { isAuthenticated, requireAuth } = useAuth();
  const [history, setHistory] = useState<{ date: string; todos: Todo[] }[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [restoring, setRestoring] = useState<number | null>(null);

  useEffect(() => {
    const loadHistory = async () => {
      try {
        const res = await fetch('/api/todos?completed=true');
        const json = await res.json();
        
        // 按日期分组，只显示昨天及之前的
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        
        const groups: Record<string, Todo[]> = {};
        
        (json.data || []).forEach((todo: Todo) => {
          if (todo.due_date) {
            const todoDate = new Date(todo.due_date);
            // 只显示昨天及之前的已完成任务
            if (todoDate < yesterday) {
              if (!groups[todo.due_date]) {
                groups[todo.due_date] = [];
              }
              groups[todo.due_date].push(todo);
            }
          }
        });
        
        // 转换为数组并按日期降序排序
        const sortedGroups = Object.entries(groups)
          .map(([date, todos]) => ({ date, todos }))
          .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        
        setHistory(sortedGroups);
        
        // 默认展开最近一周的数据
        const recent = new Set<string>();
        const oneWeekAgo = new Date(today);
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
        
        sortedGroups.forEach(({ date }) => {
          if (new Date(date) >= oneWeekAgo) {
            recent.add(date);
          }
        });
        setExpanded(recent);
      } catch (e) {
        console.error('Failed to load history:', e);
      } finally {
        setLoading(false);
      }
    };
    
    loadHistory();
  }, []);

  // 还原任务到今天
  const restoreTodo = async (todo: Todo) => {
    if (!isAuthenticated) {
      requireAuth(() => {});
      return;
    }
    
    setRestoring(todo.id);
    try {
      const today = new Date().toISOString().split('T')[0];
      await fetch('/api/todos', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: todo.id,
          due_date: today,
          completed: false, // 还原到今天，标记为未完成
        }),
      });
      
      // 通知父组件刷新
      onRestore();
    } catch (e) {
      console.error('Failed to restore todo:', e);
    } finally {
      setRestoring(null);
    }
  };

  const toggleExpand = (date: string) => {
    const newExpanded = new Set(expanded);
    if (newExpanded.has(date)) {
      newExpanded.delete(date);
    } else {
      newExpanded.add(date);
    }
    setExpanded(newExpanded);
  };

  const totalHistoryCount = history.reduce((sum, g) => sum + g.todos.length, 0);

  if (loading) {
    return (
      <div className="flex-shrink-0 border-t pt-2 mt-2">
        <div className="flex items-center justify-center py-2">
          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="flex-shrink-0 border-t pt-2 mt-2">
        <div className="text-xs text-muted-foreground text-center py-2">
          暂无历史记录
        </div>
      </div>
    );
  }

  return (
    <div className="flex-shrink-0 border-t pt-2 mt-2 max-h-48 overflow-y-auto">
      <div className="text-xs text-muted-foreground mb-2 flex items-center">
        <Calendar className="w-3 h-3 mr-1" />
        历史记录（共 {totalHistoryCount} 项）
      </div>
      <div className="space-y-2">
        {history.map(({ date, todos }) => (
          <div key={date}>
            <button
              onClick={() => toggleExpand(date)}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground w-full py-1"
            >
              {expanded.has(date) ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
              {formatDate(date)} · {todos.length} 项已完成
            </button>
            {expanded.has(date) && (
              <div className="pl-4 space-y-1 mt-1">
                {todos.map((todo) => (
                  <div
                    key={todo.id}
                    className="group flex items-center gap-2 p-1.5 rounded bg-muted/30 hover:bg-muted/50 transition-colors"
                  >
                    <div className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />
                    <span className="flex-1 text-xs line-through text-muted-foreground truncate">
                      {todo.content}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="w-5 h-5 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => restoreTodo(todo)}
                      disabled={restoring === todo.id}
                      title="还原到今天"
                    >
                      <RotateCcw className={cn("w-3 h-3 text-muted-foreground hover:text-primary", restoring === todo.id && "animate-spin")} />
                    </Button>
                    {todo.completed_at && (
                      <span className="text-xs text-muted-foreground/60 flex-shrink-0">
                        {new Date(todo.completed_at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
