'use client';

import { useLanguage } from '@/hooks/use-language';
import { Button } from '@/components/ui/button';
import { ArrowDown, Terminal, Sparkles } from 'lucide-react';
import { useState, useEffect } from 'react';

// 预定义粒子位置
const particlePositions = [
  { left: 8, top: 15, delay: 0, duration: 4 },
  { left: 20, top: 45, delay: 0.8, duration: 5 },
  { left: 35, top: 25, delay: 1.2, duration: 4.5 },
  { left: 50, top: 70, delay: 0.3, duration: 5.5 },
  { left: 65, top: 35, delay: 1.5, duration: 4.2 },
  { left: 78, top: 60, delay: 0.6, duration: 5.2 },
  { left: 90, top: 20, delay: 1.8, duration: 4.8 },
];

// 代码行装饰
const codeLines = [
  '"专注"是独立开发者最好的朋友',
  '小步快跑，快速迭代产品',
  '把创意变成用户喜欢的产品',
  '享受代码，享受创造',
];

// 数据库配置类型
interface HeroConfig {
  name?: string;
  title?: string;
  subtitle?: string;
  description?: string;
}

export function HeroSection() {
  const { t } = useLanguage();
  const [mounted, setMounted] = useState(false);
  const [currentCodeLine, setCurrentCodeLine] = useState(0);
  const [dbConfig, setDbConfig] = useState<HeroConfig | null>(null);

  useEffect(() => {
    setMounted(true);
    const interval = setInterval(() => {
      setCurrentCodeLine((prev) => (prev + 1) % codeLines.length);
    }, 3500);
    return () => clearInterval(interval);
  }, []);

  // 从数据库获取配置
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const res = await fetch('/api/config');
        const json = await res.json();
        if (json.data?.hero) {
          setDbConfig(json.data.hero as HeroConfig);
        }
      } catch (e) {
        console.error('Failed to fetch hero config:', e);
      }
    };
    fetchConfig();
  }, []);

  // 优先使用数据库配置，兜底使用翻译文件
  const heroName = dbConfig?.name || t.hero.name;
  const heroTitle = dbConfig?.title || t.hero.title;
  const heroSubtitle = dbConfig?.subtitle || t.hero.subtitle;
  const heroDescription = dbConfig?.description || t.hero.description;

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gradient-to-b from-secondary/40 via-background to-background">
      {/* 温暖工作室背景 */}
      <div className="absolute inset-0">
        {/* 柔和的光晕 */}
        <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] bg-studio-amber/10 rounded-full blur-[150px] animate-warm-glow" />
        <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-studio-warm/15 rounded-full blur-[120px] animate-warm-glow" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 right-1/3 w-[400px] h-[400px] bg-studio-cream/20 rounded-full blur-[100px] animate-warm-glow" style={{ animationDelay: '2s' }} />
      </div>
      
      {/* 浮动粒子 - 温暖色系 */}
      {mounted && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {particlePositions.map((particle, i) => (
            <div
              key={i}
              className="absolute w-2 h-2 rounded-full animate-float"
              style={{
                left: `${particle.left}%`,
                top: `${particle.top}%`,
                animationDelay: `${particle.delay}s`,
                animationDuration: `${particle.duration}s`,
                background: `linear-gradient(135deg, ${i % 2 === 0 ? 'oklch(0.70 0.15 55 / 0.4)' : 'oklch(0.65 0.08 70 / 0.4)'} , ${i % 2 === 0 ? 'oklch(0.65 0.08 70 / 0.25)' : 'oklch(0.70 0.15 55 / 0.25)'})`,
              }}
            />
          ))}
        </div>
      )}

      {/* 顶部装饰线 */}
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-studio-amber/40 to-transparent" />

      {/* 主内容 */}
      <div className="relative z-10 text-center px-4 max-w-4xl mx-auto">
        {/* 标签 */}
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-card border border-studio-amber/20 shadow-sm mb-8 animate-fade-in-up">
          <Sparkles className="w-4 h-4 text-studio-amber" />
          <span className="text-sm font-medium text-foreground/80">{heroSubtitle}</span>
        </div>

        {/* 主标题 */}
        <h1 className="text-5xl md:text-7xl font-bold mb-4 animate-fade-in-up delay-100">
          <span className="text-foreground/60">{t.hero.greeting}</span>
          <span className="gradient-text-warm"> {heroName}</span>
        </h1>

        {/* 副标题 */}
        <h2 className="text-2xl md:text-3xl font-semibold text-foreground mb-3 animate-fade-in-up delay-200">
          {heroTitle}
        </h2>

        {/* 代码行装饰 - 温暖风格 */}
        <div className="flex items-center justify-center gap-2 mb-6 animate-fade-in-up delay-300">
          <Terminal className="w-4 h-4 text-studio-amber" />
          <code className="text-sm md:text-base font-mono text-muted-foreground bg-secondary/50 px-3 py-1.5 rounded-lg">
            {codeLines[currentCodeLine]}
          </code>
          <span className="w-2 h-5 bg-studio-amber/80 animate-[blink_1s_ease-in-out_infinite]" />
        </div>

        {/* 描述 */}
        <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto animate-fade-in-up delay-400">
          {heroDescription}
        </p>

        {/* 技能标签 - 温暖风格 */}
        <div className="flex flex-wrap justify-center gap-2 mb-10 animate-fade-in-up delay-500">
          {['小程序开发', '独立开发者', '前端工程'].map((tag, i) => (
            <span key={i} className="tag-warm">
              {tag}
            </span>
          ))}
        </div>

        {/* CTA 按钮 - 温暖风格 */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center animate-fade-in-up delay-600">
          <Button
            size="lg"
            className="bg-gradient-to-r from-studio-amber to-studio-warm hover:opacity-90 text-white px-8 py-6 text-lg rounded-xl font-medium animate-pulse-soft transition-all duration-300 hover:scale-105 shadow-lg shadow-studio-amber/25"
            onClick={() => {
              document.getElementById('projects')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            <Sparkles className="w-5 h-5 mr-2" />
            {t.hero.cta}
          </Button>
        </div>

        {/* 滚动提示 */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce">
          <ArrowDown className="w-5 h-5 text-studio-amber/50" />
        </div>
      </div>

      {/* 底部装饰线 */}
      <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-border to-transparent" />

      <style jsx>{`
        .delay-100 { animation-delay: 0.1s; }
        .delay-200 { animation-delay: 0.2s; }
        .delay-300 { animation-delay: 0.3s; }
        .delay-400 { animation-delay: 0.4s; }
        .delay-500 { animation-delay: 0.5s; }
        .delay-600 { animation-delay: 0.6s; }
      `}</style>
    </section>
  );
}
