'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ExternalLink, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { authFetch } from '@/lib/auth-fetch';

interface Project {
  id: number;
  title: string;
  title_en: string;
  description: string;
  project_type: string;
  is_active: boolean;
}

export function ProjectProgress() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadProjects = async () => {
      try {
        const res = await authFetch('/api/projects?active=true');
        const json = await res.json();
        setProjects(json.data || []);
      } catch (e) {
        console.error('Failed to load projects:', e);
      } finally {
        setLoading(false);
      }
    };
    loadProjects();
  }, []);

  // 模拟进度数据（实际可以从项目表扩展进度字段）
  const getProjectProgress = (project: Project, index: number) => {
    const progresses = [75, 100, 40, 60, 20, 85];
    const statuses = ['进行中', '已完成', '计划中', '开发中', '设计中', '测试中'];
    return {
      progress: progresses[index % progresses.length],
      status: statuses[index % statuses.length],
    };
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case '已完成':
        return 'bg-green-500/10 text-green-600 border-green-500/20';
      case '进行中':
      case '开发中':
        return 'bg-primary/10 text-primary border-primary/20';
      case '测试中':
        return 'bg-orange-500/10 text-orange-600 border-orange-500/20';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            🎯 项目进度
          </CardTitle>
          <Link href="/#projects">
            <Badge variant="outline" className="cursor-pointer hover:bg-muted">
              查看全部
              <ExternalLink className="w-3 h-3 ml-1" />
            </Badge>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : projects.length > 0 ? (
          <div className="space-y-4">
            {projects.slice(0, 4).map((project, index) => {
              const { progress, status } = getProjectProgress(project, index);
              return (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}`}
                  className="block group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-sm group-hover:text-primary transition-colors truncate flex-1">
                      {project.title}
                    </span>
                    <Badge variant="outline" className={cn('text-xs ml-2', getStatusColor(status))}>
                      {status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3">
                    <Progress value={progress} className="h-2 flex-1" />
                    <span className="text-xs text-muted-foreground w-8">{progress}%</span>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <p className="text-sm">暂无进行中的项目</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
