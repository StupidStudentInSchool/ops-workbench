'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Plus, Trash2, Flag, Loader2, Target, ChevronDown, ChevronUp, Clock } from 'lucide-react';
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

export function TodayGoals() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [completedTodos, setCompletedTodos] = useState<Todo[]>([]);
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
      
      // 并行加载 todos 和 plans
      // todos: 获取今日未完成的待办
      // plans: 获取今日目标的计划
      const [todosRes, plansRes, allTodosRes] = await Promise.all([
        fetch('/api/todos?completed=false'),
        fetch('/api/plans'),
        fetch('/api/todos'), // 获取所有待办用于历史记录
      ]);
      
      const todosJson = await todosRes.json();
      const plansJson = await plansRes.json();
      const allTodosJson = await allTodosRes.json();
      
      // 只显示未完成的待办
      const todosData = (todosJson.data || [])
        .filter((t: Todo) => !t.completed)
        .map((t: Todo) => ({ ...t, source: 'todo' }));
      
      // 获取今日已完成且有完成时间的待办（历史记录）
      const completedData = (allTodosJson.data || [])
        .filter((t: Todo) => t.completed && t.due_date === today && t.completed_at)
        .map((t: Todo) => ({ ...t, source: 'todo' }))
        .sort((a: Todo, b: Todo) => {
          // 按完成时间倒序，最新完成的在最前面
          return new Date(b.completed_at!).getTime() - new Date(a.completed_at!).getTime();
        });
      
      // 过滤今日目标的计划（只显示未完成的）
      const goalsData = (plansJson.data || []).filter(
        (p: Plan) => p.is_goal && p.goal_date === today && p.status !== 'completed'
      );
      
      setTodos(todosData);
      setCompletedTodos(completedData);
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
        setTodos([{ ...json.data, source: 'todo' }, ...todos]);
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
      
      // 重新加载数据以更新列表和历史记录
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
      setPlanGoals(planGoals.map(p => 
        p.id === plan.id ? { ...p, status: newStatus } : p
      ));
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
      setTodos(todos.filter(t => t.id !== id));
    } catch (e) {
      console.error('Failed to delete todo:', e);
    }
  };

  // 统计：显示未完成的任务数量和已完成数量
  const totalPending = todos.length + planGoals.length;
  const totalCompleted = completedTodos.length;

  return (
    <div className="h-full flex flex-col p-3">
      {/* 进度统计 */}
      <div className="flex items-center justify-between mb-2">
        <div className="text-sm text-muted-foreground">
          {totalPending > 0 ? `${totalPending} 个待办` : '已完成所有目标'}
        </div>
        {totalCompleted > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setShowHistory(!showHistory)}
          >
            <Clock className="w-3 h-3 mr-1" />
            历史 {totalCompleted}
            {showHistory ? <ChevronUp className="w-3 h-3 ml-1" /> : <ChevronDown className="w-3 h-3 ml-1" />}
          </Button>
        )}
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
                  <span className="flex-1 text-sm truncate">
                    {plan.title}
                  </span>
                  <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                    计划
                  </span>
                </div>
              ))}
              
              {/* 普通待办 */}
              {todos.map((todo) => (
                <div
                  key={`todo-${todo.id}`}
                  className="group flex items-center gap-2 p-2 rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <Checkbox
                    checked={todo.completed}
                    onCheckedChange={() => toggleTodo(todo)}
                    className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                  />
                  <Flag className={cn('w-3.5 h-3.5 flex-shrink-0', priorityConfig[todo.priority as keyof typeof priorityConfig]?.color)} />
                  <span className="flex-1 text-sm truncate">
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
              
              {totalPending === 0 && !showAdd && (
                <p className="text-center text-sm text-muted-foreground py-4">
                  暂无目标，点击下方添加
                </p>
              )}
            </div>

            {/* 历史记录展开区域 */}
            {showHistory && completedTodos.length > 0 && (
              <div className="flex-shrink-0 border-t pt-2 mt-2">
                <div className="text-xs text-muted-foreground mb-2 flex items-center">
                  <Clock className="w-3 h-3 mr-1" />
                  今日已完成
                </div>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {completedTodos.map((todo) => (
                    <div
                      key={`completed-${todo.id}`}
                      className="flex items-center gap-2 p-2 rounded-lg bg-muted/30 opacity-60"
                    >
                      <div className="w-3.5 h-3.5 rounded-full bg-primary/20 flex items-center justify-center">
                        <div className="w-2 h-2 rounded-full bg-primary" />
                      </div>
                      <span className="flex-1 text-sm line-through truncate text-muted-foreground">
                        {todo.content}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {todo.completed_at ? new Date(todo.completed_at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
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
