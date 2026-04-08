'use client';

import { useLanguage } from '@/hooks/use-language';
import { useState, useEffect, useRef } from 'react';

// 默认统计数据（兜底）
const defaultStats = {
  zh: [
    { value: 30, suffix: '+', label: '项目交付' },
    { value: 50, suffix: '+', label: '合作客户' },
    { value: 5, suffix: '年', label: '开发经验' },
    { value: 100, suffix: '+', label: '技术文章' },
  ],
  en: [
    { value: 30, suffix: '+', label: 'Projects' },
    { value: 50, suffix: '+', label: 'Clients' },
    { value: 5, suffix: 'Years', label: 'Experience' },
    { value: 100, suffix: '+', label: 'Articles' },
  ],
};

// 数据库配置类型
interface StatsConfig {
  projects?: { value: number; suffix: string };
  clients?: { value: number; suffix: string };
  experience?: { value: number; suffix: string };
  articles?: { value: number; suffix: string };
}

function AnimatedNumber({ value, suffix }: { value: number; suffix: string }) {
  const [count, setCount] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      { threshold: 0.1 }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return;

    const duration = 2000;
    const steps = 60;
    const stepDuration = duration / steps;
    const increment = value / steps;
    let current = 0;

    const timer = setInterval(() => {
      current += increment;
      if (current >= value) {
        setCount(value);
        clearInterval(timer);
      } else {
        setCount(Math.floor(current));
      }
    }, stepDuration);

    return () => clearInterval(timer);
  }, [isVisible, value]);

  return (
    <div ref={ref} className="text-4xl md:text-5xl font-bold gradient-text-tech">
      {count}{suffix}
    </div>
  );
}

export function StatsSection() {
  const { language, t } = useLanguage();
  const [dbConfig, setDbConfig] = useState<StatsConfig | null>(null);

  // 从数据库获取配置
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const res = await fetch('/api/config');
        const json = await res.json();
        if (json.data?.stats) {
          setDbConfig(json.data.stats as StatsConfig);
        }
      } catch (e) {
        console.error('Failed to fetch stats config:', e);
      }
    };
    fetchConfig();
  }, []);

  // 构建统计数据：优先数据库，兜底默认值
  const currentStats = dbConfig ? [
    { 
      value: dbConfig.projects?.value || 30, 
      suffix: dbConfig.projects?.suffix || '+', 
      label: t.stats.projects 
    },
    { 
      value: dbConfig.clients?.value || 50, 
      suffix: dbConfig.clients?.suffix || '+', 
      label: t.stats.clients 
    },
    { 
      value: dbConfig.experience?.value || 5, 
      suffix: dbConfig.experience?.suffix || language === 'zh' ? '年' : 'Years', 
      label: t.stats.experience 
    },
    { 
      value: dbConfig.articles?.value || 100, 
      suffix: dbConfig.articles?.suffix || '+', 
      label: t.stats.articles 
    },
  ] : defaultStats[language];

  return (
    <section className="py-16 px-4 relative overflow-hidden">
      {/* 背景 */}
      <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-background to-primary/5" />
      
      {/* 网格背景 */}
      <div className="absolute inset-0 grid-bg-light opacity-30" />
      
      <div className="max-w-6xl mx-auto relative z-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8">
          {currentStats.map((stat, index) => (
            <div key={index} className="text-center group">
              <div className="mb-2">
                <AnimatedNumber value={stat.value} suffix={stat.suffix} />
              </div>
              <p className="text-sm text-muted-foreground font-medium">{stat.label}</p>
              
              {/* 装饰线 */}
              <div className="mt-4 h-1 bg-secondary rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-primary/40 to-primary/80 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
