// FIRE (Financial Independence, Retire Early) 计算工具

export interface FinanceItem {
  id: string;
  name: string;
  amount: number;
  type: 'income' | 'expense' | 'asset' | 'liability';
  created_at: string;
  updated_at: string;
}

export interface FireResult {
  monthlyIncome: number;
  monthlyExpense: number;
  monthlySurplus: number;
  savingsRate: number;
  netAssets: number;
  fireTarget: number;
  daysToFire: number;
  retireDate: string;
  progress: number;
  projectionData: ProjectionPoint[];
}

export interface ProjectionPoint {
  month: number;
  assets: number;
  date: string;
}

/**
 * 计算 FIRE 结果
 * @param items 用户的所有财务条目
 * @param annualReturnRate 预期年回报率（默认 7%）
 * @returns FIRE 计算结果
 */
export function calculateFire(
  items: FinanceItem[],
  annualReturnRate: number = 0.07
): FireResult {
  // 汇总各类别
  const monthlyIncome = items
    .filter((i) => i.type === 'income')
    .reduce((sum, i) => sum + i.amount, 0);

  const monthlyExpense = items
    .filter((i) => i.type === 'expense')
    .reduce((sum, i) => sum + i.amount, 0);

  const totalAssets = items
    .filter((i) => i.type === 'asset')
    .reduce((sum, i) => sum + i.amount, 0);

  const totalLiabilities = items
    .filter((i) => i.type === 'liability')
    .reduce((sum, i) => sum + Math.abs(i.amount), 0);

  const monthlySurplus = monthlyIncome - monthlyExpense;
  const netAssets = totalAssets - totalLiabilities;

  // 储蓄率
  const savingsRate = monthlyIncome > 0 ? (monthlySurplus / monthlyIncome) * 100 : 0;

  // FIRE 目标金额 = 年支出 × 25（4% 法则）
  const annualExpense = monthlyExpense * 12;
  const fireTarget = annualExpense * 25;

  // 计算距退休天数（考虑复利 + 每月定投）
  const monthlyReturnRate = annualReturnRate / 12;
  const daysToFire = calculateDaysToFire(
    netAssets,
    fireTarget,
    monthlySurplus,
    monthlyReturnRate
  );

  // 预计退休日期
  const retireDate = calculateRetireDate(daysToFire);

  // 进度
  const progress = fireTarget > 0 ? Math.min((netAssets / fireTarget) * 100, 100) : 0;

  // 生成资产增长预测数据
  const projectionData = generateProjection(
    netAssets,
    monthlySurplus,
    monthlyReturnRate,
    fireTarget,
    daysToFire
  );

  return {
    monthlyIncome,
    monthlyExpense,
    monthlySurplus,
    savingsRate,
    netAssets,
    fireTarget,
    daysToFire,
    retireDate,
    progress,
    projectionData,
  };
}

/**
 * 计算达到 FIRE 目标所需天数
 * 使用逐月模拟法（考虑复利 + 每月定投）
 */
function calculateDaysToFire(
  currentAssets: number,
  fireTarget: number,
  monthlySurplus: number,
  monthlyReturnRate: number
): number {
  // 已经达到目标
  if (currentAssets >= fireTarget) return 0;

  // 没有结余且资产不足，永远无法退休
  if (monthlySurplus <= 0 && currentAssets < fireTarget) return -1;

  // 逐月模拟（最多 1200 个月 = 100 年）
  const maxMonths = 1200;
  let assets = currentAssets;

  for (let month = 1; month <= maxMonths; month++) {
    // 本月收益
    assets = assets * (1 + monthlyReturnRate);
    // 本月新增储蓄
    assets += monthlySurplus;

    if (assets >= fireTarget) {
      // 近似转为天数
      return Math.round((month / 12) * 365);
    }
  }

  return -1; // 100 年内无法达成
}

/**
 * 计算预计退休日期
 */
function calculateRetireDate(daysToFire: number): string {
  if (daysToFire <= 0) {
    if (daysToFire === 0) return '已达成！';
    return '无法达成';
  }

  const now = new Date();
  const retireDate = new Date(now.getTime() + daysToFire * 24 * 60 * 60 * 1000);
  return `${retireDate.getFullYear()}年${retireDate.getMonth() + 1}月`;
}

/**
 * 生成资产增长预测数据（每月一个点）
 */
function generateProjection(
  currentAssets: number,
  monthlySurplus: number,
  monthlyReturnRate: number,
  fireTarget: number,
  daysToFire: number
): ProjectionPoint[] {
  const points: ProjectionPoint[] = [];

  // 计算总月数
  const totalMonths = daysToFire > 0
    ? Math.ceil((daysToFire / 365) * 12) + 12
    : 120; // 默认展示 10 年

  const displayMonths = Math.min(totalMonths, 600); // 最多 50 年
  const step = displayMonths > 120 ? Math.floor(displayMonths / 60) : 1; // 采样，最多 60 个点

  let assets = currentAssets;
  const now = new Date();

  for (let month = 0; month <= displayMonths; month += step) {
    const date = new Date(now.getFullYear(), now.getMonth() + month, 1);
    points.push({
      month,
      assets: Math.round(assets),
      date: `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}`,
    });

    // 模拟 step 个月的复利
    for (let s = 0; s < step && month + s < displayMonths; s++) {
      assets = assets * (1 + monthlyReturnRate) + monthlySurplus;
    }
  }

  return points;
}

/**
 * 格式化金额
 */
export function formatMoney(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 10000) {
    return `${(amount / 10000).toFixed(1)}万`;
  }
  return amount.toLocaleString('zh-CN', { maximumFractionDigits: 0 });
}

/**
 * 格式化天数
 */
export function formatDays(days: number): string {
  if (days <= 0) {
    if (days === 0) return '已达成！';
    return '无法达成';
  }

  const years = Math.floor(days / 365);
  const remainDays = days % 365;
  const months = Math.floor(remainDays / 30);

  if (years > 0 && months > 0) {
    return `${years}年${months}个月`;
  }
  if (years > 0) {
    return `${years}年`;
  }
  return `${months}个月`;
}
