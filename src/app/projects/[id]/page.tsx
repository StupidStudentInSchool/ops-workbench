'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Navbar } from '@/components/navbar';
import { Footer } from '@/components/footer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, ExternalLink, Github, Play, QrCode } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Link from 'next/link';

// 判断内容是否为 HTML（富文本）
function isHtmlContent(content: string): boolean {
  if (!content) return false;
  // 检查是否包含 HTML 标签
  const htmlTagRegex = /<[a-z][\s\S]*>/i;
  return htmlTagRegex.test(content.trim());
}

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
  content: string;
  video_url: string;
}

// 从 B 站 URL 提取 BV 号或 AV 号
function getBilibiliEmbedUrl(url: string): string | null {
  if (!url) return null;
  
  // 匹配 BV 号
  const bvMatch = url.match(/BV([a-zA-Z0-9]+)/);
  if (bvMatch) {
    return `https://player.bilibili.com/player.html?bvid=BV${bvMatch[1]}&high_quality=1&autoplay=0`;
  }
  
  // 匹配 AV 号
  const avMatch = url.match(/av(\d+)/);
  if (avMatch) {
    return `https://player.bilibili.com/player.html?aid=${avMatch[1]}&high_quality=1&autoplay=0`;
  }
  
  return null;
}

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState<'zh' | 'en'>('zh');

  useEffect(() => {
    // 获取语言设置
    const savedLang = localStorage.getItem('language');
    if (savedLang) {
      setLanguage(savedLang as 'zh' | 'en');
    }
    
    // 获取项目详情
    const fetchProject = async () => {
      try {
        const res = await fetch(`/api/projects/${params.id}`);
        const json = await res.json();
        if (json.data) {
          setProject(json.data);
        }
      } catch (e) {
        console.error('Failed to fetch project:', e);
      } finally {
        setLoading(false);
      }
    };
    
    fetchProject();
  }, [params.id]);

  if (loading) {
    return (
      <main className="min-h-screen bg-background">
        <Navbar />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
        </div>
        <Footer />
      </main>
    );
  }

  if (!project) {
    return (
      <main className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 py-20 text-center">
          <h1 className="text-2xl font-bold mb-4">项目未找到</h1>
          <p className="text-muted-foreground mb-6">该项目可能已被删除或不存在</p>
          <Button onClick={() => router.push('/#projects')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            返回首页
          </Button>
        </div>
        <Footer />
      </main>
    );
  }

  const title = language === 'zh' ? project.title : (project.title_en || project.title);
  const description = language === 'zh' ? project.description : (project.description_en || project.description);
  const bilibiliUrl = getBilibiliEmbedUrl(project.video_url);

  return (
    <main className="min-h-screen bg-background">
      <Navbar />
      
      <article className="max-w-4xl mx-auto px-4 py-12">
        {/* 返回按钮 */}
        <Button
          variant="ghost"
          className="mb-8"
          onClick={() => router.push('/#projects')}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          {language === 'zh' ? '返回项目列表' : 'Back to Projects'}
        </Button>

        {/* 头部信息 */}
        <header className="mb-8">
          <h1 className="text-3xl md:text-4xl font-bold mb-4 gradient-text-tech">
            {title}
          </h1>
          <p className="text-lg text-muted-foreground mb-4">
            {description}
          </p>
          
          {/* 标签 */}
          <div className="flex flex-wrap gap-2 mb-6">
            {project.tags?.map((tag, i) => (
              <Badge key={i} variant="secondary">
                {tag}
              </Badge>
            ))}
          </div>

          {/* 操作按钮 */}
          <div className="flex flex-wrap gap-3">
            {project.project_type === 'link' && project.project_url && (
              <Button asChild>
                <a href={project.project_url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="w-4 h-4 mr-2" />
                  {language === 'zh' ? '在线演示' : 'Live Demo'}
                </a>
              </Button>
            )}
            {project.source_url && (
              <Button variant="outline" asChild>
                <a href={project.source_url} target="_blank" rel="noopener noreferrer">
                  <Github className="w-4 h-4 mr-2" />
                  {language === 'zh' ? '源代码' : 'Source Code'}
                </a>
              </Button>
            )}
          </div>
        </header>

        {/* 封面图 */}
        {project.image_url && (
          <div className="mb-8 rounded-xl overflow-hidden border border-border">
            <img
              src={project.image_url}
              alt={title}
              className="w-full aspect-video object-cover"
            />
          </div>
        )}

        {/* 视频播放器 */}
        {project.project_type === 'video' && bilibiliUrl && (
          <Card className="mb-8 overflow-hidden">
            <CardContent className="p-0">
              <div className="aspect-video">
                <iframe
                  src={bilibiliUrl}
                  className="w-full h-full"
                  allowFullScreen
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* 小程序类型 - 显示提示 */}
        {project.project_type === 'miniprogram' && (
          <Card className="mb-8 bg-primary/5 border-primary/20">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <QrCode className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold mb-2">
                    {language === 'zh' ? '小程序项目' : 'Mini Program'}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {language === 'zh' 
                      ? '这是微信小程序项目，无法在网页端直接演示。请扫描小程序二维码或在微信中搜索使用。'
                      : 'This is a WeChat Mini Program that cannot be demonstrated directly on the web. Please scan the QR code or search in WeChat.'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 内容区域 */}
        {project.content && (
          <div className="max-w-none">
            {isHtmlContent(project.content) ? (
              // 富文本 HTML 内容
              <div 
                className="prose prose-neutral dark:prose-invert max-w-none
                  prose-headings:text-foreground prose-headings:font-bold prose-headings:scroll-mt-20
                  prose-h1:text-3xl prose-h1:mb-4 prose-h1:mt-8 prose-h1:pb-3 prose-h1:border-b prose-h1:border-border
                  prose-h2:text-2xl prose-h2:mb-3 prose-h2:mt-6 prose-h2:pb-2 prose-h2:border-b prose-h2:border-border
                  prose-h3:text-xl prose-h3:mb-2 prose-h3:mt-5
                  prose-h4:text-lg prose-h4:mb-2 prose-h4:mt-4
                  prose-p:text-muted-foreground prose-p:leading-7 prose-p:my-4
                  prose-a:text-primary prose-a:underline prose-a:font-medium prose-a:hover:text-primary/80
                  prose-img:rounded-lg prose-img:max-w-full prose-img:shadow-sm prose-img:my-4
                  prose-code:text-primary prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-sm prose-code:before:content-none prose-code:after:content-none
                  prose-pre:bg-muted prose-pre:border prose-pre:border-border prose-pre:rounded-lg prose-pre:overflow-x-auto prose-pre:my-4 prose-pre:p-4
                  prose-blockquote:border-l-4 prose-blockquote:border-l-primary prose-blockquote:bg-muted/50 prose-blockquote:py-2 prose-blockquote:px-4 prose-blockquote:rounded-r-lg prose-blockquote:my-4
                  prose-ul:text-muted-foreground prose-ol:text-muted-foreground prose-ul:my-4 prose-ol:my-4 prose-ul:pl-6 prose-ol:pl-6
                  prose-li:marker:text-primary prose-li:my-2
                  prose-strong:text-foreground prose-strong:font-bold
                  prose-em:text-muted-foreground prose-em:italic
                  prose-hr:border-border prose-hr:my-8
                  prose-table:border-collapse prose-table:my-4 prose-table:w-full
                  prose-th:bg-muted prose-th:border prose-th:border-border prose-th:px-4 prose-th:py-2 prose-th:text-left prose-th:font-semibold
                  prose-td:border prose-td:border-border prose-td:px-4 prose-td:py-2
                  hover:prose-tr:bg-muted/30"
                dangerouslySetInnerHTML={{ __html: project.content }}
              />
            ) : (
              // Markdown 内容
              <article className="prose prose-neutral dark:prose-invert max-w-none
                prose-headings:text-foreground prose-headings:font-bold prose-headings:scroll-mt-20
                prose-h1:text-3xl prose-h1:mb-4 prose-h1:mt-8 prose-h1:pb-3 prose-h1:border-b prose-h1:border-border
                prose-h2:text-2xl prose-h2:mb-3 prose-h2:mt-6 prose-h2:pb-2 prose-h2:border-b prose-h2:border-border
                prose-h3:text-xl prose-h3:mb-2 prose-h3:mt-5
                prose-h4:text-lg prose-h4:mb-2 prose-h4:mt-4
                prose-p:text-muted-foreground prose-p:leading-7 prose-p:my-4
                prose-a:text-primary prose-a:underline prose-a:font-medium prose-a:hover:text-primary/80
                prose-img:rounded-lg prose-img:max-w-full prose-img:shadow-sm prose-img:my-4
                prose-code:text-primary prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-sm prose-code:before:content-none prose-code:after:content-none
                prose-pre:bg-muted prose-pre:border prose-pre:border-border prose-pre:rounded-lg prose-pre:overflow-x-auto prose-pre:my-4 prose-pre:p-4
                prose-blockquote:border-l-4 prose-blockquote:border-l-primary prose-blockquote:bg-muted/50 prose-blockquote:py-2 prose-blockquote:px-4 prose-blockquote:rounded-r-lg prose-blockquote:my-4 prose-blockquote:not-italic
                prose-ul:text-muted-foreground prose-ol:text-muted-foreground prose-ul:my-4 prose-ol:my-4 prose-ul:pl-6 prose-ol:pl-6
                prose-li:marker:text-primary prose-li:my-2
                prose-strong:text-foreground prose-strong:font-bold
                prose-em:text-muted-foreground prose-em:italic
                prose-hr:border-border prose-hr:my-8
                prose-table:border-collapse prose-table:my-4 prose-table:w-full
                prose-th:bg-muted prose-th:border prose-th:border-border prose-th:px-4 prose-th:py-2 prose-th:text-left prose-th:font-semibold
                prose-td:border prose-td:border-border prose-td:px-4 prose-td:py-2
                hover:prose-tr:bg-muted/30">
                <ReactMarkdown 
                  remarkPlugins={[remarkGfm]}
                  components={{
                    // 代码块语法高亮提示
                    pre: ({ children, ...props }) => (
                      <pre {...props} className="relative group">
                        {children}
                      </pre>
                    ),
                    // 图片点击放大
                    img: ({ src, alt, ...props }) => {
                      const imgSrc = typeof src === 'string' ? src : undefined;
                      return imgSrc ? (
                        <a href={imgSrc} target="_blank" rel="noopener noreferrer" className="block">
                          <img src={imgSrc} alt={alt || ''} {...props} className="cursor-pointer hover:opacity-90 transition-opacity" />
                        </a>
                      ) : null;
                    },
                  }}
                >
                  {project.content}
                </ReactMarkdown>
              </article>
            )}
          </div>
        )}

        {/* 无内容提示 */}
        {!project.content && project.project_type !== 'video' && (
          <div className="text-center py-12 text-muted-foreground">
            {language === 'zh' ? '暂无详细内容' : 'No detailed content available'}
          </div>
        )}
      </article>

      <Footer />
    </main>
  );
}
