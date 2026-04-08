'use client';

import { useLanguage } from '@/hooks/use-language';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ExternalLink, Github, ArrowUpRight, Play, Smartphone, FileText, Link2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import Link from 'next/link';

interface Project {
  id: number;
  title: string;
  title_en: string;
  description: string;
  description_en: string;
  tags: string[];
  image_url: string;
  project_url: string;
  source_url: string;
  project_type: string;
}

// 项目类型配置
const projectTypeConfig = {
  link: { icon: Link2, label: '网站', labelEn: 'Web' },
  miniprogram: { icon: Smartphone, label: '小程序', labelEn: 'Mini Program' },
  video: { icon: Play, label: '视频', labelEn: 'Video' },
  markdown: { icon: FileText, label: '文档', labelEn: 'Docs' },
};

export function ProjectsSection() {
  const { t, language } = useLanguage();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await fetch('/api/projects?active=true');
        const json = await res.json();
        if (json.data) {
          setProjects(json.data);
        } else {
          // 如果没有数据，使用翻译文件中的默认数据
          setProjects([]);
        }
      } catch (error) {
        console.error('Failed to load projects:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchProjects();
  }, []);

  // 使用数据库数据或默认翻译数据
  const displayProjects = projects.length > 0 ? projects : t.projects.items.map((p, i) => ({
    id: i + 1,
    title: p.title,
    title_en: p.title,
    description: p.description,
    description_en: p.description,
    tags: p.tags,
    image_url: p.image,
    project_url: p.link,
    source_url: '',
    project_type: 'link',
  }));

  return (
    <section id="projects" className="py-24 px-4 relative overflow-hidden">
      {/* 网格背景 */}
      <div className="absolute inset-0 grid-bg-light opacity-30" />
      
      <div className="max-w-6xl mx-auto relative z-10">
        {/* 标题 */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 mb-4">
            <div className="w-1.5 h-1.5 rounded-full bg-primary" />
            <span className="text-xs font-medium text-primary uppercase tracking-wider">Portfolio</span>
          </div>
          <h2 className="text-4xl md:text-5xl font-bold mb-4 gradient-text-tech">
            {t.projects.title}
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            {t.projects.subtitle}
          </p>
        </div>

        {/* 项目卡片网格 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayProjects.map((project, index) => {
            const typeConfig = projectTypeConfig[project.project_type as keyof typeof projectTypeConfig] || projectTypeConfig.link;
            const TypeIcon = typeConfig.icon;
            
            return (
            <Link key={project.id || index} href={`/projects/${project.id}`}>
              <Card className="group bg-card border border-border/50 hover:border-primary/30 card-hover overflow-hidden transition-all duration-300 cursor-pointer h-full">
                {/* 项目预览区 */}
                <div className="relative h-44 overflow-hidden bg-gradient-to-br from-primary/5 via-secondary/50 to-accent/5">
                  {/* 网格背景 */}
                  <div className="absolute inset-0 grid-bg-light opacity-50" />
                  
                  {/* 项目编号 */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-8xl font-bold text-primary/10 group-hover:text-primary/20 transition-colors">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  
                  {/* 角落装饰 */}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-400/80" />
                    <div className="w-2.5 h-2.5 rounded-full bg-yellow-400/80" />
                    <div className="w-2.5 h-2.5 rounded-full bg-green-400/80" />
                  </div>
                  
                  {/* 类型标签 */}
                  <div className="absolute top-3 right-3">
                    <div className="px-2.5 py-1 text-xs font-medium bg-primary/10 border border-primary/20 rounded-full text-primary flex items-center gap-1">
                      <TypeIcon className="w-3 h-3" />
                      {language === 'zh' ? typeConfig.label : typeConfig.labelEn}
                    </div>
                  </div>
                </div>

                <CardContent className="p-5">
                  {/* 项目标题 */}
                  <h3 className="text-lg font-semibold mb-2 text-foreground group-hover:text-primary transition-colors flex items-center gap-2">
                    {language === 'zh' ? project.title : (project.title_en || project.title)}
                    <ArrowUpRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity text-primary" />
                  </h3>

                  {/* 项目描述 */}
                  <p className="text-muted-foreground text-sm mb-4 leading-relaxed line-clamp-2">
                    {language === 'zh' ? project.description : (project.description_en || project.description)}
                  </p>

                  {/* 技术标签 */}
                  <div className="flex flex-wrap gap-1.5">
                    {(project.tags || []).map((tag, tagIndex) => (
                      <Badge
                        key={tagIndex}
                        variant="secondary"
                        className="px-2 py-0.5 text-xs font-medium bg-secondary/80 text-muted-foreground hover:text-primary"
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </Link>
            );
          })}
        </div>

        {/* 更多项目提示 */}
        <div className="text-center mt-12">
          <div className="inline-flex items-center gap-3 text-muted-foreground text-sm">
            <div className="w-12 h-px bg-border" />
            <span>{language === 'zh' ? '更多项目持续迭代中' : 'More projects in development'}</span>
            <div className="w-12 h-px bg-border" />
          </div>
        </div>
      </div>
    </section>
  );
}
