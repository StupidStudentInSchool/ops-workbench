'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Clock, CheckCircle, Target, TrendingUp } from 'lucide-react';

interface StatItem {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  progress?: number;
  color: string;
}

interface TodayStatsProps {
  completedCount: number;
  totalCount: number;
}

export function TodayStats({ completedCount, totalCount }: TodayStatsProps) {
  const stats: StatItem[] = [
    {
      icon: <CheckCircle className="w-4 h-4" />,
      label: '已完成',
      value: `${completedCount}/${totalCount}`,
      progress: totalCount > 0 ? (completedCount / totalCount) * 100 : 0,
      color: 'text-green-500',
    },
    {
      icon: <Clock className="w-4 h-4" />,
      label: '专注时长',
      value: '4.5h',
      color: 'text-blue-500',
    },
    {
      icon: <Target className="w-4 h-4" />,
      label: '目标达成',
      value: '85%',
      progress: 85,
      color: 'text-primary',
    },
    {
      icon: <TrendingUp className="w-4 h-4" />,
      label: '效率评分',
      value: '92',
      color: 'text-orange-500',
    },
  ];

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          📊 今日统计
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4">
          {stats.map((stat, index) => (
            <div key={index} className="space-y-2">
              <div className="flex items-center gap-2">
                <span className={stat.color}>{stat.icon}</span>
                <span className="text-xs text-muted-foreground">{stat.label}</span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold">{stat.value}</span>
              </div>
              {stat.progress !== undefined && (
                <Progress value={stat.progress} className="h-1.5" />
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
