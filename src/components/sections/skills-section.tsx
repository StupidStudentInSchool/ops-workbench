'use client';

import { useLanguage } from '@/hooks/use-language';
import { Card, CardContent } from '@/components/ui/card';
import { Smartphone, Code, Layers, Lightbulb, Megaphone, Palette } from 'lucide-react';
import { useState, useEffect } from 'react';

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  smartphone: Smartphone,
  code: Code,
  layers: Layers,
  lightbulb: Lightbulb,
  megaphone: Megaphone,
  palette: Palette,
};

interface Skill {
  id: number;
  name: string;
  name_en: string;
  description: string;
  description_en: string;
  icon: string;
  progress: number;
}

export function SkillsSection() {
  const { t, language } = useLanguage();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSkills = async () => {
      try {
        const res = await fetch('/api/skills?active=true');
        const json = await res.json();
        if (json.data) {
          setSkills(json.data);
        }
      } catch (error) {
        console.error('Failed to load skills:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchSkills();
  }, []);

  // 使用数据库数据或默认翻译数据
  const displaySkills = skills.length > 0 ? skills : t.skills.items.map((s, i) => ({
    id: i,
    name: s.name,
    name_en: s.name,
    description: s.description,
    description_en: s.description,
    icon: s.icon,
    progress: 80 + i * 2,
  }));

  return (
    <section id="skills" className="py-24 px-4 relative overflow-hidden bg-secondary/20">
      {/* 网格背景 */}
      <div className="absolute inset-0 grid-bg-light opacity-40" />
      
      <div className="max-w-6xl mx-auto relative z-10">
        {/* 标题 */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 mb-4">
            <div className="w-1.5 h-1.5 rounded-full bg-primary" />
            <span className="text-xs font-medium text-primary uppercase tracking-wider">Skills</span>
          </div>
          <h2 className="text-4xl md:text-5xl font-bold mb-4 gradient-text-tech">
            {t.skills.title}
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            {t.skills.subtitle}
          </p>
        </div>

        {/* 技能卡片网格 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {displaySkills.map((skill, index) => {
            const IconComponent = iconMap[skill.icon] || Code;
            return (
              <Card
                key={skill.id || index}
                className="group bg-card border border-border/50 hover:border-primary/30 card-hover transition-all duration-300"
              >
                <CardContent className="p-6">
                  {/* 图标 */}
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                    <IconComponent className="w-6 h-6 text-primary" />
                  </div>

                  {/* 技能名称 */}
                  <h3 className="text-lg font-semibold mb-2 text-foreground group-hover:text-primary transition-colors">
                    {language === 'zh' ? skill.name : (skill.name_en || skill.name)}
                  </h3>

                  {/* 描述 */}
                  <p className="text-muted-foreground text-sm leading-relaxed mb-4">
                    {language === 'zh' ? skill.description : (skill.description_en || skill.description)}
                  </p>

                  {/* 进度条装饰 */}
                  <div className="progress-tech">
                    <div 
                      className="progress-tech-bar transition-all duration-700"
                      style={{ width: `${skill.progress}%` }}
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
