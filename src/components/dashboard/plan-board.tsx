'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  ChevronRight,
  ChevronDown,
  Plus,
  Loader2,
  MoreHorizontal,
  Pencil,
  Trash2,
  Target,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';
import { authFetch } from '@/lib/auth-fetch';

// 自定义事件：计划数据变更
const PLAN_CHANGED_EVENT = 'plan-data-changed';

// 触发计划数据变更事件
function notifyPlanChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PLAN_CHANGED_EVENT));
  }
}

interface Plan {
  id: number;
  title: string;
  description?: string;
  level: string;
  progress: number;
  status: string;
  parent_id: number | null;
  is_goal: boolean;
  goal_date: string | null;
  start_date?: string;
  end_date?: string;
  sort_order?: number;
  children?: Plan[];
}

// 层级配置
const levelConfig = {
  year: { label: '年度目标', icon: '🎯', color: 'text-primary' },
  quarter: { label: '季度计划', icon: '📅', color: 'text-blue-500' },
  month: { label: '月度计划', icon: '📆', color: 'text-cyan-500' },
  week: { label: '本周任务', icon: '📝', color: 'text-green-500' },
};

const levelOrder = ['year', 'quarter', 'month', 'week'];

// 获取今天的日期字符串
function getTodayStr(): string {
  return new Date().toISOString().split('T')[0];
}

// 获取当月最后一天的日期字符串
function getMonthEndStr(): string {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return lastDay.toISOString().split('T')[0];
}

// 格式化日期显示
function formatDateRange(startDate?: string, endDate?: string): string {
  if (!startDate && !endDate) return '';
  
  const formatSingle = (dateStr: string) => {
    const date = new Date(dateStr);
    return `${date.getMonth() + 1}/${date.getDate()}`;
  };
  
  if (startDate && endDate) {
    return `${formatSingle(startDate)} - ${formatSingle(endDate)}`;
  } else if (startDate) {
    return `${formatSingle(startDate)} 起`;
  } else {
    return `截止 ${formatSingle(endDate!)}`;
  }
}

// 构建树形结构
function buildTree(plans: Plan[]): Plan[] {
  const map = new Map<number, Plan>();
  const roots: Plan[] = [];

  // 先创建所有节点的映射
  plans.forEach(plan => {
    map.set(plan.id, { ...plan, children: [] });
  });

  // 构建树
  plans.forEach(plan => {
    const node = map.get(plan.id)!;
    if (plan.parent_id && map.has(plan.parent_id)) {
      map.get(plan.parent_id)!.children!.push(node);
    } else {
      roots.push(node);
    }
  });

  // 按层级排序，然后按完成状态排序（未完成在前）
  roots.sort((a, b) => {
    // 先按层级排序
    const levelDiff = levelOrder.indexOf(a.level) - levelOrder.indexOf(b.level);
    if (levelDiff !== 0) return levelDiff;
    
    // 同层级按完成状态排序（未完成在前）
    const aCompleted = a.status === 'completed' ? 1 : 0;
    const bCompleted = b.status === 'completed' ? 1 : 0;
    return aCompleted - bCompleted;
  });

  // 对子节点也进行排序
  const sortChildren = (nodes: Plan[]) => {
    nodes.forEach(node => {
      if (node.children && node.children.length > 0) {
        node.children.sort((a, b) => {
          const aCompleted = a.status === 'completed' ? 1 : 0;
          const bCompleted = b.status === 'completed' ? 1 : 0;
          return aCompleted - bCompleted;
        });
        sortChildren(node.children);
      }
    });
  };
  sortChildren(roots);

  return roots;
}

// 计算节点进度（基于子任务）
function calculateProgress(plan: Plan): number {
  if (!plan.children || plan.children.length === 0) {
    return plan.status === 'completed' ? 100 : plan.progress;
  }
  
  const totalProgress = plan.children.reduce((sum, child) => {
    return sum + calculateProgress(child);
  }, 0);
  
  return Math.round(totalProgress / plan.children.length);
}

// 统计完成情况
function getStats(plan: Plan): { total: number; completed: number } {
  let total = 0;
  let completed = 0;

  const count = (node: Plan) => {
    if (!node.children || node.children.length === 0) {
      total++;
      if (node.status === 'completed') completed++;
    } else {
      node.children.forEach(count);
    }
  };

  count(plan);
  return { total, completed };
}

export function PlanBoard() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [parentPlan, setParentPlan] = useState<Plan | null>(null);
  const [saving, setSaving] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const { isAuthenticated, requireAuth } = useAuth();

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    level: 'week',
    is_goal: false,
    start_date: '',
    end_date: '',
  });

  const loadPlans = useCallback(async () => {
    try {
      const res = await authFetch('/api/plans');
      const json = await res.json();
      setPlans(json.data || []);
      // 默认展开所有有子任务的节点
      const nodesWithChildren = (json.data || [])
        .filter((p: Plan) => p.parent_id !== null)
        .map((p: Plan) => p.parent_id);
      setExpandedIds(new Set(nodesWithChildren));
    } catch (e) {
      console.error('Failed to load plans:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // 只有登录后才加载数据
    if (isAuthenticated) {
      loadPlans();
    } else {
      setPlans([]);
      setLoading(false);
    }
  }, [isAuthenticated, loadPlans]);

  // 监听计划数据变更事件（来自其他组件）
  useEffect(() => {
    const handlePlanChanged = () => {
      loadPlans();
    };
    
    window.addEventListener(PLAN_CHANGED_EVENT, handlePlanChanged);
    return () => {
      window.removeEventListener(PLAN_CHANGED_EVENT, handlePlanChanged);
    };
  }, [loadPlans]);

  // 树形数据
  const treeData = useMemo(() => buildTree(plans), [plans]);

  // 根据父任务确定子任务层级
  const getChildLevel = (parentLevel: string): string => {
    const idx = levelOrder.indexOf(parentLevel);
    return idx < levelOrder.length - 1 ? levelOrder[idx + 1] : 'week';
  };

  // 打开新增对话框
  const openAddDialog = (parent?: Plan) => {
    if (!isAuthenticated) {
      requireAuth(() => {});
      return;
    }
    setEditingPlan(null);
    setParentPlan(parent || null);
    const defaultLevel = parent ? getChildLevel(parent.level) : 'year';
    setFormData({
      title: '',
      description: '',
      level: defaultLevel,
      is_goal: false,
      start_date: getTodayStr(),
      end_date: getMonthEndStr(),
    });
    setDialogOpen(true);
  };

  // 打开编辑对话框
  const openEditDialog = (plan: Plan) => {
    if (!isAuthenticated) {
      requireAuth(() => {});
      return;
    }
    setEditingPlan(plan);
    setParentPlan(null);
    setFormData({
      title: plan.title,
      description: plan.description || '',
      level: plan.level,
      is_goal: plan.is_goal || false,
      start_date: plan.start_date || '',
      end_date: plan.end_date || '',
    });
    setDialogOpen(true);
  };

  // 切换展开状态
  const toggleExpand = (id: number) => {
    const newSet = new Set(expandedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setExpandedIds(newSet);
  };

  // 切换任务完成状态
  const toggleComplete = async (plan: Plan) => {
    if (!isAuthenticated) {
      requireAuth(() => {});
      return;
    }

    const newStatus = plan.status === 'completed' ? 'in_progress' : 'completed';
    
    try {
      const res = await authFetch('/api/plans', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: plan.id,
          status: newStatus,
          progress: newStatus === 'completed' ? 100 : 0,
        }),
      });
      const json = await res.json();
      if (json.data) {
        setPlans(plans.map(p => p.id === plan.id ? json.data : p));
        notifyPlanChanged(); // 通知其他组件
      }
    } catch {
      console.error('Failed to toggle status');
    }
  };

  // 保存计划
  const handleSave = async () => {
    if (!formData.title.trim()) {
      alert('请输入任务标题');
      return;
    }

    setSaving(true);
    try {
      if (editingPlan) {
        const res = await authFetch('/api/plans', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingPlan.id,
            ...formData,
          }),
        });
        const json = await res.json();
        if (json.error) {
          alert('更新失败: ' + json.error);
        } else {
          setPlans(plans.map(p => p.id === editingPlan.id ? json.data : p));
          setDialogOpen(false);
          notifyPlanChanged(); // 通知其他组件
        }
      } else {
        const res = await authFetch('/api/plans', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...formData,
            parent_id: parentPlan?.id || null,
          }),
        });
        const json = await res.json();
        if (json.error) {
          alert('创建失败: ' + json.error);
        } else {
          setPlans([json.data, ...plans]);
          // 展开父节点
          if (parentPlan) {
            setExpandedIds(new Set([...expandedIds, parentPlan.id]));
          }
          setDialogOpen(false);
          notifyPlanChanged(); // 通知其他组件
        }
      }
    } catch {
      alert('操作失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  // 删除计划
  const handleDelete = async (plan: Plan) => {
    if (!isAuthenticated) {
      requireAuth(() => {});
      return;
    }

    const hasChildren = plans.some(p => p.parent_id === plan.id);
    const message = hasChildren
      ? `确定要删除"${plan.title}"及其所有子任务吗？`
      : `确定要删除"${plan.title}"吗？`;
    
    if (!confirm(message)) return;

    try {
      // 先删除子任务
      if (hasChildren) {
        const childIds = plans.filter(p => p.parent_id === plan.id).map(p => p.id);
        for (const childId of childIds) {
          await authFetch(`/api/plans?id=${childId}`, { method: 'DELETE' });
        }
      }
      
      const res = await authFetch(`/api/plans?id=${plan.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.error) {
        alert('删除失败: ' + json.error);
      } else {
        setPlans(plans.filter(p => p.id !== plan.id && p.parent_id !== plan.id));
        notifyPlanChanged(); // 通知其他组件
      }
    } catch {
      alert('删除失败，请重试');
    }
  };

  // 渲染树节点
  const renderNode = (plan: Plan, depth: number = 0) => {
    const children = plans.filter(p => p.parent_id === plan.id);
    const hasChildren = children.length > 0;
    const isExpanded = expandedIds.has(plan.id);
    const progress = calculateProgress(plan);
    const stats = getStats(plan);
    const levelCfg = levelConfig[plan.level as keyof typeof levelConfig];
    const isCompleted = plan.status === 'completed';
    const dateRange = formatDateRange(plan.start_date, plan.end_date);

    return (
      <div key={plan.id} className="select-none">
        <div
          className={cn(
            'group flex items-center gap-2 py-2 px-3 rounded-lg hover:bg-muted/50 transition-colors',
            depth > 0 && 'ml-6 border-l-2 border-muted pl-4'
          )}
        >
          {/* 展开/收起按钮 */}
          {hasChildren ? (
            <button
              onClick={() => toggleExpand(plan.id)}
              className="p-0.5 hover:bg-muted rounded"
            >
              {isExpanded ? (
                <ChevronDown className="w-4 h-4 text-muted-foreground" />
              ) : (
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              )}
            </button>
          ) : (
            <span className="w-5" />
          )}

          {/* 完成状态 */}
          <button
            onClick={() => toggleComplete(plan)}
            className={cn(
              'p-0.5 rounded-full transition-colors',
              isCompleted ? 'text-green-500' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {isCompleted ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <Circle className="w-5 h-5" />
            )}
          </button>

          {/* 层级图标和标题 */}
          <span className={levelCfg?.color}>{levelCfg?.icon}</span>
          <div className="flex-1 min-w-0">
            <span className={cn(
              'font-medium truncate block',
              isCompleted && 'line-through text-muted-foreground'
            )}>
              {plan.title}
            </span>
            {dateRange && (
              <span className="text-xs text-muted-foreground block mt-0.5">
                📅 {dateRange}
              </span>
            )}
          </div>

          {/* 今日目标标记 */}
          {plan.is_goal && (
            <span title="今日目标">
              <Target className="w-4 h-4 text-orange-500" />
            </span>
          )}

          {/* 进度/统计 */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {hasChildren ? (
              <span>{stats.completed}/{stats.total} 完成</span>
            ) : (
              <span>{progress}%</span>
            )}
          </div>

          {/* 进度条 */}
          <div className="w-16">
            <Progress value={progress} className="h-1.5" />
          </div>

          {/* 操作按钮 */}
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={() => openAddDialog(plan)}
              title="添加子任务"
            >
              <Plus className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={() => openEditDialog(plan)}
              title="编辑"
            >
              <Pencil className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-destructive hover:text-destructive"
              onClick={() => handleDelete(plan)}
              title="删除"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        {/* 子任务 */}
        {hasChildren && isExpanded && (
          <div className="mt-1">
            {children
              .sort((a, b) => {
                // 先按完成状态排序（未完成在前）
                const aCompleted = a.status === 'completed' ? 1 : 0;
                const bCompleted = b.status === 'completed' ? 1 : 0;
                if (aCompleted !== bCompleted) return aCompleted - bCompleted;
                // 再按 sort_order 排序
                return (a.sort_order || 0) - (b.sort_order || 0);
              })
              .map(child => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col p-3">
      {/* 新增按钮 */}
      <div className="flex items-center justify-end mb-2">
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          onClick={() => openAddDialog()}
        >
          <Plus className="w-4 h-4 mr-1" />
          新增
        </Button>
      </div>
      
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : treeData.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <p className="text-sm mb-4">暂无计划</p>
            <Button variant="outline" size="sm" onClick={() => openAddDialog()}>
              创建第一个计划
            </Button>
          </div>
        ) : (
          <div className="space-y-1">
            {treeData.map(plan => renderNode(plan))}
          </div>
        )}
      </div>

      {/* 新增/编辑对话框 */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingPlan ? '编辑任务' : parentPlan ? `添加子任务 - ${parentPlan.title}` : '新增计划'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="title">标题 *</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="输入任务标题"
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="level">层级</Label>
              <select
                id="level"
                value={formData.level}
                onChange={(e) => setFormData({ ...formData, level: e.target.value })}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                disabled={!!parentPlan}
              >
                {Object.entries(levelConfig).map(([key, config]) => (
                  <option key={key} value={key}>{config.icon} {config.label}</option>
                ))}
              </select>
              {parentPlan && (
                <p className="text-xs text-muted-foreground mt-1">
                  子任务层级自动设置为 {levelConfig[getChildLevel(parentPlan.level) as keyof typeof levelConfig]?.label}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="is_goal"
                checked={formData.is_goal}
                onCheckedChange={(checked) => setFormData({ ...formData, is_goal: !!checked })}
              />
              <Label htmlFor="is_goal" className="cursor-pointer">
                添加到今日目标
              </Label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="start_date">开始日期</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={formData.start_date}
                  onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="end_date">结束日期</Label>
                <Input
                  id="end_date"
                  type="date"
                  value={formData.end_date}
                  onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="description">描述</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="输入任务描述..."
                className="mt-1"
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSave} disabled={saving || !formData.title.trim()}>
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                  保存中...
                </>
              ) : (
                '保存'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
