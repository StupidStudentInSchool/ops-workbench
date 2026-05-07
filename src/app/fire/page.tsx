'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, ArrowLeft, Plus, Trash2, TrendingUp, TrendingDown, Wallet, PiggyBank, Flame } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { authFetch } from '@/lib/auth-fetch';
import {
  calculateFire,
  formatMoney,
  formatDays,
  type FinanceItem,
  type FireResult,
} from '@/lib/fire-calculator';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';

type ItemType = 'income' | 'expense' | 'asset' | 'liability';

interface NewItemForm {
  name: string;
  amount: string;
}

export default function FirePage() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();

  const [items, setItems] = useState<FinanceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [annualReturnRate, setAnnualReturnRate] = useState(7);
  const [fireResult, setFireResult] = useState<FireResult | null>(null);

  // 新增项目表单
  const [addingType, setAddingType] = useState<ItemType | null>(null);
  const [newItem, setNewItem] = useState<NewItemForm>({ name: '', amount: '' });

  // 加载数据
  const fetchItems = useCallback(async () => {
    try {
      const response = await authFetch('/api/fire');
      const result = await response.json();
      if (result.data) {
        setItems(result.data);
      }
    } catch (error) {
      console.error('Failed to fetch fire items:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  // 计算结果
  useEffect(() => {
    if (items.length > 0) {
      const result = calculateFire(items, annualReturnRate / 100);
      setFireResult(result);
    } else {
      setFireResult(null);
    }
  }, [items, annualReturnRate]);

  // 添加项目
  const handleAddItem = useCallback(async () => {
    if (!addingType || !newItem.name || !newItem.amount) return;

    const amount = parseFloat(newItem.amount);
    if (isNaN(amount) || amount <= 0) return;

    try {
      const response = await authFetch('/api/fire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newItem.name,
          amount,
          type: addingType,
        }),
      });
      const result = await response.json();
      if (result.data) {
        setItems((prev) => [...prev, result.data]);
      }
    } catch (error) {
      console.error('Failed to add item:', error);
    }

    setNewItem({ name: '', amount: '' });
    setAddingType(null);
  }, [addingType, newItem]);

  // 删除项目
  const handleDeleteItem = useCallback(async (id: string) => {
    try {
      await authFetch(`/api/fire/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (error) {
      console.error('Failed to delete item:', error);
    }
  }, []);

  // 按类型分组
  const incomeItems = items.filter((i) => i.type === 'income');
  const expenseItems = items.filter((i) => i.type === 'expense');
  const assetItems = items.filter((i) => i.type === 'asset');
  const liabilityItems = items.filter((i) => i.type === 'liability');

  const monthlyIncome = incomeItems.reduce((s, i) => s + i.amount, 0);
  const monthlyExpense = expenseItems.reduce((s, i) => s + i.amount, 0);
  const totalAssets = assetItems.reduce((s, i) => s + i.amount, 0);
  const totalLiabilities = liabilityItems.reduce((s, i) => s + i.amount, 0);

  if (isLoading || loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* 顶部导航 */}
      <header className="border-b bg-background px-6 py-3 flex items-center gap-4 sticky top-0 z-10">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push('/')}
          className="gap-1"
        >
          <ArrowLeft className="w-4 h-4" />
          返回工作台
        </Button>
        <div className="flex-1">
          <h1 className="text-lg font-semibold flex items-center gap-2">
            <Flame className="w-5 h-5 text-orange-500" />
            提前退休目标计划器
          </h1>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>预期年回报率</span>
          <Input
            type="number"
            value={annualReturnRate}
            onChange={(e) => setAnnualReturnRate(Number(e.target.value))}
            className="w-16 h-8 text-center"
            min={0}
            max={30}
            step={0.5}
          />
          <span>%</span>
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-6 space-y-6">
        {/* 倒计时区域 */}
        {fireResult && (
          <div className="border rounded-lg p-6 text-center space-y-2">
            <div className="text-sm text-muted-foreground">距退休还有</div>
            <div className="text-4xl font-bold tracking-tight">
              {fireResult.daysToFire > 0 ? (
                <>
                  <span className="text-orange-500">{fireResult.daysToFire.toLocaleString()}</span>
                  <span className="text-lg font-normal text-muted-foreground ml-2">天</span>
                </>
              ) : fireResult.daysToFire === 0 ? (
                <span className="text-green-600">已达成！</span>
              ) : (
                <span className="text-muted-foreground">无法达成</span>
              )}
            </div>
            <div className="text-lg text-muted-foreground">
              {fireResult.retireDate} 自由！
            </div>
            {/* 进度条 */}
            <div className="max-w-md mx-auto mt-4">
              <div className="flex justify-between text-xs text-muted-foreground mb-1">
                <span>当前 {formatMoney(fireResult.netAssets)}</span>
                <span>目标 {formatMoney(fireResult.fireTarget)}</span>
              </div>
              <div className="h-3 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-orange-500 rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(Math.min(fireResult.progress, 100), 0)}%` }}
                />
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                进度 {fireResult.progress.toFixed(1)}%
              </div>
            </div>
          </div>
        )}

        {/* 空状态 */}
        {!fireResult && items.length === 0 && (
          <div className="border rounded-lg p-12 text-center text-muted-foreground space-y-2">
            <Flame className="w-12 h-12 mx-auto text-orange-300" />
            <p className="text-lg font-medium">开始规划你的财务自由之路</p>
            <p className="text-sm">在下方添加你的收入、支出、资产和负债信息</p>
          </div>
        )}

        {/* 四列数据区 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 收入项目 */}
          <div className="border rounded-lg">
            <div className="px-4 py-3 border-b flex items-center justify-between">
              <h3 className="font-medium flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-green-600" />
                收入项目
              </h3>
              <span className="text-sm text-muted-foreground">
                月合计 <span className="text-foreground font-medium">+{monthlyIncome.toLocaleString()}</span>
              </span>
            </div>
            <div className="divide-y">
              {incomeItems.map((item) => (
                <div key={item.id} className="px-4 py-2.5 flex items-center justify-between group">
                  <span className="text-sm">{item.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-mono">+{item.amount.toLocaleString()}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => handleDeleteItem(item.id)}
                    >
                      <Trash2 className="w-3 h-3 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
              ))}
              {addingType === 'income' ? (
                <div className="px-4 py-2.5 flex items-center gap-2">
                  <Input
                    placeholder="名称"
                    value={newItem.name}
                    onChange={(e) => setNewItem((p) => ({ ...p, name: e.target.value }))}
                    className="h-8 flex-1"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddItem();
                      if (e.key === 'Escape') { setAddingType(null); setNewItem({ name: '', amount: '' }); }
                    }}
                  />
                  <Input
                    placeholder="月金额"
                    type="number"
                    value={newItem.amount}
                    onChange={(e) => setNewItem((p) => ({ ...p, amount: e.target.value }))}
                    className="h-8 w-28"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddItem();
                      if (e.key === 'Escape') { setAddingType(null); setNewItem({ name: '', amount: '' }); }
                    }}
                  />
                  <Button size="sm" className="h-8" onClick={handleAddItem}>确认</Button>
                  <Button size="sm" variant="ghost" className="h-8" onClick={() => { setAddingType(null); setNewItem({ name: '', amount: '' }); }}>取消</Button>
                </div>
              ) : (
                <div className="px-4 py-2.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-muted-foreground"
                    onClick={() => setAddingType('income')}
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    添加收入项目
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* 支出项目 */}
          <div className="border rounded-lg">
            <div className="px-4 py-3 border-b flex items-center justify-between">
              <h3 className="font-medium flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-red-500" />
                支出项目
              </h3>
              <span className="text-sm text-muted-foreground">
                月合计 <span className="text-foreground font-medium">-{monthlyExpense.toLocaleString()}</span>
              </span>
            </div>
            <div className="divide-y">
              {expenseItems.map((item) => (
                <div key={item.id} className="px-4 py-2.5 flex items-center justify-between group">
                  <span className="text-sm">{item.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-mono text-muted-foreground">-{item.amount.toLocaleString()}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => handleDeleteItem(item.id)}
                    >
                      <Trash2 className="w-3 h-3 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
              ))}
              {addingType === 'expense' ? (
                <div className="px-4 py-2.5 flex items-center gap-2">
                  <Input
                    placeholder="名称"
                    value={newItem.name}
                    onChange={(e) => setNewItem((p) => ({ ...p, name: e.target.value }))}
                    className="h-8 flex-1"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddItem();
                      if (e.key === 'Escape') { setAddingType(null); setNewItem({ name: '', amount: '' }); }
                    }}
                  />
                  <Input
                    placeholder="月金额"
                    type="number"
                    value={newItem.amount}
                    onChange={(e) => setNewItem((p) => ({ ...p, amount: e.target.value }))}
                    className="h-8 w-28"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddItem();
                      if (e.key === 'Escape') { setAddingType(null); setNewItem({ name: '', amount: '' }); }
                    }}
                  />
                  <Button size="sm" className="h-8" onClick={handleAddItem}>确认</Button>
                  <Button size="sm" variant="ghost" className="h-8" onClick={() => { setAddingType(null); setNewItem({ name: '', amount: '' }); }}>取消</Button>
                </div>
              ) : (
                <div className="px-4 py-2.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-muted-foreground"
                    onClick={() => setAddingType('expense')}
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    添加支出项目
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* 资产项目 */}
          <div className="border rounded-lg">
            <div className="px-4 py-3 border-b flex items-center justify-between">
              <h3 className="font-medium flex items-center gap-2">
                <Wallet className="w-4 h-4 text-blue-500" />
                资产
              </h3>
              <span className="text-sm text-muted-foreground">
                合计 <span className="text-foreground font-medium">{totalAssets.toLocaleString()}</span>
              </span>
            </div>
            <div className="divide-y">
              {assetItems.map((item) => (
                <div key={item.id} className="px-4 py-2.5 flex items-center justify-between group">
                  <span className="text-sm">{item.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-mono">{item.amount.toLocaleString()}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => handleDeleteItem(item.id)}
                    >
                      <Trash2 className="w-3 h-3 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
              ))}
              {addingType === 'asset' ? (
                <div className="px-4 py-2.5 flex items-center gap-2">
                  <Input
                    placeholder="名称"
                    value={newItem.name}
                    onChange={(e) => setNewItem((p) => ({ ...p, name: e.target.value }))}
                    className="h-8 flex-1"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddItem();
                      if (e.key === 'Escape') { setAddingType(null); setNewItem({ name: '', amount: '' }); }
                    }}
                  />
                  <Input
                    placeholder="金额"
                    type="number"
                    value={newItem.amount}
                    onChange={(e) => setNewItem((p) => ({ ...p, amount: e.target.value }))}
                    className="h-8 w-28"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddItem();
                      if (e.key === 'Escape') { setAddingType(null); setNewItem({ name: '', amount: '' }); }
                    }}
                  />
                  <Button size="sm" className="h-8" onClick={handleAddItem}>确认</Button>
                  <Button size="sm" variant="ghost" className="h-8" onClick={() => { setAddingType(null); setNewItem({ name: '', amount: '' }); }}>取消</Button>
                </div>
              ) : (
                <div className="px-4 py-2.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-muted-foreground"
                    onClick={() => setAddingType('asset')}
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    添加资产
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* 负债项目 */}
          <div className="border rounded-lg">
            <div className="px-4 py-3 border-b flex items-center justify-between">
              <h3 className="font-medium flex items-center gap-2">
                <PiggyBank className="w-4 h-4 text-amber-500" />
                负债
              </h3>
              <span className="text-sm text-muted-foreground">
                合计 <span className="text-foreground font-medium">-{totalLiabilities.toLocaleString()}</span>
              </span>
            </div>
            <div className="divide-y">
              {liabilityItems.map((item) => (
                <div key={item.id} className="px-4 py-2.5 flex items-center justify-between group">
                  <span className="text-sm">{item.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-mono text-muted-foreground">-{item.amount.toLocaleString()}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => handleDeleteItem(item.id)}
                    >
                      <Trash2 className="w-3 h-3 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
              ))}
              {addingType === 'liability' ? (
                <div className="px-4 py-2.5 flex items-center gap-2">
                  <Input
                    placeholder="名称"
                    value={newItem.name}
                    onChange={(e) => setNewItem((p) => ({ ...p, name: e.target.value }))}
                    className="h-8 flex-1"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddItem();
                      if (e.key === 'Escape') { setAddingType(null); setNewItem({ name: '', amount: '' }); }
                    }}
                  />
                  <Input
                    placeholder="金额"
                    type="number"
                    value={newItem.amount}
                    onChange={(e) => setNewItem((p) => ({ ...p, amount: e.target.value }))}
                    className="h-8 w-28"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddItem();
                      if (e.key === 'Escape') { setAddingType(null); setNewItem({ name: '', amount: '' }); }
                    }}
                  />
                  <Button size="sm" className="h-8" onClick={handleAddItem}>确认</Button>
                  <Button size="sm" variant="ghost" className="h-8" onClick={() => { setAddingType(null); setNewItem({ name: '', amount: '' }); }}>取消</Button>
                </div>
              ) : (
                <div className="px-4 py-2.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-muted-foreground"
                    onClick={() => setAddingType('liability')}
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    添加负债
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 月度概览 */}
        {fireResult && (
          <div className="border rounded-lg p-4">
            <h3 className="font-medium mb-3">月度概览</h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-center">
              <div>
                <div className="text-xs text-muted-foreground">月收入</div>
                <div className="text-lg font-medium text-green-600">+{fireResult.monthlyIncome.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">月支出</div>
                <div className="text-lg font-medium text-red-500">-{fireResult.monthlyExpense.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">月结余</div>
                <div className={`text-lg font-medium ${fireResult.monthlySurplus >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                  {fireResult.monthlySurplus >= 0 ? '+' : ''}{fireResult.monthlySurplus.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">储蓄率</div>
                <div className="text-lg font-medium">{fireResult.savingsRate.toFixed(1)}%</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">净资产</div>
                <div className="text-lg font-medium">{formatMoney(fireResult.netAssets)}</div>
              </div>
            </div>
          </div>
        )}

        {/* 复利增长曲线 */}
        {fireResult && fireResult.projectionData.length > 1 && (
          <div className="border rounded-lg p-4">
            <h3 className="font-medium mb-3">资产增长预测</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={fireResult.projectionData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11 }}
                    className="text-muted-foreground"
                  />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v: number) => formatMoney(v)}
                    className="text-muted-foreground"
                  />
                  <Tooltip
                    formatter={(value: number) => [formatMoney(value), '资产']}
                    labelFormatter={(label: string) => `时间: ${label}`}
                  />
                  <ReferenceLine
                    y={fireResult.fireTarget}
                    stroke="hsl(24.6 95% 53.1%)"
                    strokeDasharray="6 3"
                    label={{ value: `FIRE 目标 ${formatMoney(fireResult.fireTarget)}`, position: 'insideTopRight', fontSize: 11 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="assets"
                    stroke="hsl(24.6 95% 53.1%)"
                    fill="hsl(24.6 95% 53.1% / 0.1)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
