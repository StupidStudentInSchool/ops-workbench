'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, Trash2, Flag, Loader2, Target, ChevronDown, ChevronUp, Clock, Calendar, RotateCcw, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';
import { authFetch } from '@/lib/auth-fetch';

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

const priorityConfig: Record<number, { label: string; color: string; bg: string }> = {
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
  const [showHistoryDialog, setShowHistoryDialog] = useState(false);
  const { isAuthenticated, requireAuth } = useAuth();

  const loadData = useCallback(async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      // 并行加载所有待办和计划
      const [todosRes, plansRes] = await Promise.all([
        authFetch('/api/todos'),
        authFetch('/api/plans'),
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
    // 只有登录后才加载数据
    if (isAuthenticated) {
      loadData();
    } else {
      // 未登录时清空数据
      setAllTodos([]);
      setPlanGoals([]);
      setLoading(false);
    }
  }, [isAuthenticated, loadData]);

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
      const res = await authFetch('/api/todos', {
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
      await authFetch('/api/todos', {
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
      await authFetch('/api/plans', {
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
      await authFetch(`/api/todos?id=${id}`, { method: 'DELETE' });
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
            onClick={() => setShowHistoryDialog(true)}
          >
            <Clock className="w-3 h-3 mr-1" />
            历史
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

      {/* 历史记录弹框 */}
      <HistoryDialog 
        open={showHistoryDialog} 
        onOpenChange={setShowHistoryDialog}
        onRestore={loadData}
      />
    </div>
  );
}

// 历史记录弹框组件
function HistoryDialog({ open, onOpenChange, onRestore }: { 
  open: boolean; 
  onOpenChange: (open: boolean) => void;
  onRestore: () => void;
}) {
  const { isAuthenticated, requireAuth } = useAuth();
  const [history, setHistory] = useState<{ date: string; todos: Todo[] }[]>([]);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    
    const loadHistory = async () => {
      try {
        const res = await authFetch('/api/todos?completed=true');
        const json = await res.json();
        
        // 按日期分组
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
      } catch (e) {
        console.error('Failed to load history:', e);
      } finally {
        setLoading(false);
      }
    };
    
    loadHistory();
  }, [open]);

  // 还原任务到今天
  const restoreTodo = async (todo: Todo) => {
    if (!isAuthenticated) {
      requireAuth(() => {});
      return;
    }
    
    setRestoring(todo.id);
    try {
      const restoreDate = new Date().toISOString().split('T')[0];
      await authFetch('/api/todos', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: todo.id,
          due_date: restoreDate,
          completed: false,
        }),
      });
      
      // 刷新历史列表
      const res = await authFetch('/api/todos?completed=true');
      const json = await res.json();
      
      const now = new Date();
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      
      const groups: Record<string, Todo[]> = {};
      
      (json.data || []).forEach((t: Todo) => {
        if (t.due_date) {
          const todoDate = new Date(t.due_date);
          if (todoDate < yesterday) {
            if (!groups[t.due_date]) {
              groups[t.due_date] = [];
            }
            groups[t.due_date].push(t);
          }
        }
      });
      
      const sortedGroups = Object.entries(groups)
        .map(([date, todos]) => ({ date, todos }))
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      
      setHistory(sortedGroups);
      onRestore();
    } catch (e) {
      console.error('Failed to restore todo:', e);
    } finally {
      setRestoring(null);
    }
  };

  const totalHistoryCount = history.reduce((sum, g) => sum + g.todos.length, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <div className="flex items-center justify-between pr-8">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Calendar className="w-5 h-5" />
              历史完成记录
              <span className="text-sm font-normal text-muted-foreground">
                （共 {totalHistoryCount} 项）
              </span>
            </DialogTitle>
          </div>
        </DialogHeader>
        
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : history.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              暂无历史记录
            </div>
          ) : (
            <div className="space-y-6 pr-2">
              {history.map(({ date, todos }) => (
                <div key={date}>
                  <div className="sticky top-0 bg-background/95 backdrop-blur py-2 z-10 border-b">
                    <h3 className="text-base font-semibold flex items-center gap-2">
                      <span className="text-lg">{getDateEmoji(date)}</span>
                      {formatDateFull(date)}
                      <span className="text-sm font-normal text-muted-foreground">
                        · {todos.length} 项已完成
                      </span>
                    </h3>
                  </div>
                  <div className="space-y-3 mt-3">
                    {todos.map((todo) => (
                      <div
                        key={todo.id}
                        className="flex items-start gap-3 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors group"
                      >
                        <div className="w-3 h-3 rounded-full bg-green-500 mt-1.5 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-base leading-relaxed line-through text-muted-foreground">
                            {todo.content}
                          </p>
                          <div className="flex items-center gap-4 mt-2">
                            {todo.completed_at && (
                              <span className="text-sm text-muted-foreground flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {new Date(todo.completed_at).toLocaleTimeString('zh-CN', { 
                                  hour: '2-digit', 
                                  minute: '2-digit' 
                                })}
                              </span>
                            )}
                            {priorityConfig[todo.priority] && (
                              <span className={cn(
                                "text-xs px-2 py-0.5 rounded",
                                priorityConfig[todo.priority].bg,
                                priorityConfig[todo.priority].color
                              )}>
                                {priorityConfig[todo.priority].label}
                              </span>
                            )}
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                          onClick={() => restoreTodo(todo)}
                          disabled={restoring === todo.id}
                        >
                          <RotateCcw className={cn(
                            "w-4 h-4 mr-1", 
                            restoring === todo.id && "animate-spin"
                          )} />
                          还原
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// 格式化完整日期
function formatDateFull(dateStr: string): string {
  const date = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  
  const dateOnly = date.toISOString().split('T')[0];
  const todayOnly = today.toISOString().split('T')[0];
  const yesterdayOnly = yesterday.toISOString().split('T')[0];
  
  if (dateOnly === todayOnly) return '今天';
  if (dateOnly === yesterdayOnly) return '昨天';
  
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

// 获取日期对应的 emoji
function getDateEmoji(dateStr: string): string {
  const date = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  
  const dateOnly = date.toISOString().split('T')[0];
  const todayOnly = today.toISOString().split('T')[0];
  const yesterdayOnly = yesterday.toISOString().split('T')[0];
  
  if (dateOnly === todayOnly) return '📅';
  if (dateOnly === yesterdayOnly) return '🗓️';
  
  // 根据星期几返回不同 emoji
  const dayOfWeek = date.getDay();
  const weekEmojis = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return weekEmojis[dayOfWeek];
}
