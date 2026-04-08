'use client';

import { useLanguage } from '@/hooks/use-language';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Mail, MessageCircle, Github, BookOpen, ArrowUpRight, Send } from 'lucide-react';
import { useState, useEffect } from 'react';

// 默认联系方式（兜底）
const defaultContact = {
  email: 'hello@opc.dev',
  wechat: 'OPC_Dev',
  github: 'github.com/opc-dev',
  blog: 'blog.opc.dev',
};

// 数据库配置类型
interface ContactConfig {
  email?: string;
  wechat?: string;
  github?: string;
  blog?: string;
}

export function ContactSection() {
  const { t } = useLanguage();
  const [dbConfig, setDbConfig] = useState<ContactConfig | null>(null);

  // 从数据库获取配置
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const res = await fetch('/api/config');
        const json = await res.json();
        if (json.data?.contact) {
          setDbConfig(json.data.contact as ContactConfig);
        }
      } catch (e) {
        console.error('Failed to fetch contact config:', e);
      }
    };
    fetchConfig();
  }, []);

  // 构建联系方式：优先数据库，兜底默认值
  const contactData = {
    email: dbConfig?.email || defaultContact.email,
    wechat: dbConfig?.wechat || defaultContact.wechat,
    github: dbConfig?.github || defaultContact.github,
    blog: dbConfig?.blog || defaultContact.blog,
  };

  const contactItems = [
    { 
      icon: Mail, 
      label: t.contact.email, 
      value: contactData.email, 
      href: `mailto:${contactData.email}` 
    },
    { 
      icon: MessageCircle, 
      label: t.contact.wechat, 
      value: contactData.wechat, 
      href: '#' 
    },
    { 
      icon: Github, 
      label: t.contact.github, 
      value: contactData.github, 
      href: contactData.github.startsWith('http') ? contactData.github : `https://${contactData.github}` 
    },
    { 
      icon: BookOpen, 
      label: t.contact.blog, 
      value: contactData.blog, 
      href: contactData.blog.startsWith('http') ? contactData.blog : `https://${contactData.blog}` 
    },
  ];

  return (
    <section id="contact" className="py-24 px-4 relative overflow-hidden bg-secondary/20">
      {/* 网格背景 */}
      <div className="absolute inset-0 grid-bg-light opacity-40" />
      
      {/* 装饰光晕 */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-primary/10 rounded-full blur-[100px]" />
      
      <div className="max-w-4xl mx-auto relative z-10">
        {/* 标题 */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 mb-4">
            <div className="w-1.5 h-1.5 rounded-full bg-primary" />
            <span className="text-xs font-medium text-primary uppercase tracking-wider">Contact</span>
          </div>
          <h2 className="text-4xl md:text-5xl font-bold mb-4 gradient-text-tech">
            {t.contact.title}
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            {t.contact.subtitle}
          </p>
        </div>

        {/* 联系方式卡片 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-12">
          {contactItems.map((item, index) => {
            const IconComponent = item.icon;
            return (
              <Card
                key={index}
                className="group bg-card border border-border/50 hover:border-primary/30 card-hover cursor-pointer transition-all duration-300"
                onClick={() => item.href !== '#' && window.open(item.href, '_blank')}
              >
                <CardContent className="p-5 flex items-center gap-4">
                  <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                    <IconComponent className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-muted-foreground">{item.label}</p>
                    <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate">
                      {item.value}
                    </p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* CTA */}
        <div className="text-center">
          <Button
            size="lg"
            className="bg-primary hover:bg-primary/90 text-white px-8 py-6 text-lg rounded-xl font-medium animate-pulse-soft transition-all duration-300 hover:scale-105 shadow-lg shadow-primary/20"
            onClick={() => window.open(`mailto:${contactData.email}`, '_blank')}
          >
            <Send className="w-5 h-5 mr-2" />
            {t.contact.sendMessage}
          </Button>
        </div>
      </div>
    </section>
  );
}
