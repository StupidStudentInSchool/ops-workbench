'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowUpRight } from 'lucide-react';
import { useLanguage } from '@/hooks/use-language';

interface Tool {
  id: number;
  name: string;
  name_en: string;
  description: string;
  description_en: string;
  icon: string;
  url: string;
  category: string;
}

// 判断是否是图片URL
function isImageUrl(url: string): boolean {
  return url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/');
}

export function ToolsSection() {
  const [tools, setTools] = useState<Tool[]>([]);
  const [loading, setLoading] = useState(true);
  const { language } = useLanguage();

  useEffect(() => {
    const fetchTools = async () => {
      try {
        const res = await fetch('/api/tools?active=true');
        const json = await res.json();
        if (json.data) setTools(json.data);
      } catch (error) {
        console.error('Failed to load tools:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchTools();
  }, []);

  if (loading || tools.length === 0) return null;

  return (
    <section id="tools" className="py-24 px-4 relative overflow-hidden bg-secondary/20">
      {/* 网格背景 */}
      <div className="absolute inset-0 grid-bg-light opacity-40" />
      
      <div className="max-w-6xl mx-auto relative z-10">
        {/* 标题 */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 mb-4">
            <div className="w-1.5 h-1.5 rounded-full bg-primary" />
            <span className="text-xs font-medium text-primary uppercase tracking-wider">Tools</span>
          </div>
          <h2 className="text-4xl md:text-5xl font-bold mb-4 gradient-text-tech">
            {language === 'zh' ? '工具中心' : 'Tool Center'}
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            {language === 'zh' ? '常用工具和应用入口' : 'Quick access to tools and applications'}
          </p>
        </div>

        {/* 工具卡片网格 */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {tools.map((tool) => (
            <Card
              key={tool.id}
              className="group bg-card border border-border/50 hover:border-primary/30 card-hover cursor-pointer transition-all duration-300"
              onClick={() => window.open(tool.url, '_blank')}
            >
              <CardContent className="p-5 text-center">
                {/* 图标 - 支持emoji和图片URL */}
                <div className="w-12 h-12 mx-auto mb-3 flex items-center justify-center text-3xl">
                  {tool.icon && isImageUrl(tool.icon) ? (
                    <img 
                      src={tool.icon} 
                      alt={tool.name} 
                      className="w-10 h-10 object-contain"
                      onError={(e) => {
                        // 图片加载失败时显示默认图标
                        e.currentTarget.style.display = 'none';
                        const parent = e.currentTarget.parentElement;
                        if (parent) parent.innerHTML = '🔧';
                      }}
                    />
                  ) : (
                    <span>{tool.icon || '🔧'}</span>
                  )}
                </div>
                
                {/* 名称 */}
                <h3 className="font-medium text-foreground group-hover:text-primary transition-colors mb-1">
                  {language === 'zh' ? tool.name : (tool.name_en || tool.name)}
                </h3>
                
                {/* 描述 */}
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {language === 'zh' ? tool.description : (tool.description_en || tool.description)}
                </p>
                
                {/* 箭头 */}
                <ArrowUpRight className="w-4 h-4 text-primary/50 mx-auto mt-3 opacity-0 group-hover:opacity-100 transition-opacity" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
