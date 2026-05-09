'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { IconPicker } from '@/components/ui/icon-picker';
import RichTextEditor from '@/components/ui/rich-text-editor';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogFooter,
  DialogDescription 
} from '@/components/ui/dialog';
import { 
  Plus, 
  Pencil, 
  Trash2, 
  ExternalLink,
  Code2,
  Wrench,
  Star,
  Settings,
  ArrowLeft,
  Loader2,
  LogOut,
  GripVertical,
  Save
} from 'lucide-react';
import Link from 'next/link';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';


interface Project {
  id?: number;
  title: string;
  title_en: string;
  description: string;
  description_en: string;
  tags: string[];
  image_url: string;
  project_url: string;
  source_url: string;
  project_type: string; // link/miniprogram/video/markdown
  content: string; // Markdown 内容
  video_url: string; // 视频链接
  sort_order: number;
  is_active: boolean;
}

interface Tool {
  id?: number;
  name: string;
  name_en: string;
  description: string;
  description_en: string;
  icon: string;
  url: string;
  category: string;
  sort_order: number;
  is_active: boolean;
}

interface Skill {
  id?: number;
  name: string;
  name_en: string;
  description: string;
  description_en: string;
  icon: string;
  progress: number;
  sort_order: number;
  is_active: boolean;
}

type TabType = 'projects' | 'tools' | 'skills' | 'config';

// 可排序的工具卡片组件
interface SortableToolCardProps {
  tool: Tool;
  onEdit: (tool: Tool) => void;
  onDelete: (id: number) => void;
}

function SortableToolCard({ tool, onEdit, onDelete }: SortableToolCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: tool.id! });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  // 判断是否是图片URL
  const isImageUrl = tool.icon?.startsWith('http://') || tool.icon?.startsWith('https://') || tool.icon?.startsWith('/');

  return (
    <Card ref={setNodeRef} style={style} className="group">
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2">
            {/* 拖拽手柄 */}
            <button
              className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground"
              {...attributes}
              {...listeners}
            >
              <GripVertical className="w-4 h-4" />
            </button>
            <div className="w-8 h-8 flex items-center justify-center text-xl">
              {tool.icon && isImageUrl ? (
                <img src={tool.icon} alt={tool.name} className="w-6 h-6 object-contain" />
              ) : (
                <span>{tool.icon || '🔧'}</span>
              )}
            </div>
            <div>
              <h3 className="font-medium">{tool.name}</h3>
              {tool.name_en && <span className="text-xs text-muted-foreground">{tool.name_en}</span>}
            </div>
          </div>
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => onEdit(tool)}>
              <Pencil className="w-3 h-3" />
            </Button>
            <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-red-500" onClick={() => onDelete(tool.id!)}>
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{tool.description}</p>
        <div className="flex items-center justify-between">
          <Badge variant="outline">{tool.category}</Badge>
          <a href={tool.url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline">
            访问 →
          </a>
        </div>
      </CardContent>
    </Card>
  );
}


const emptyProject: Project = {
  title: '', title_en: '', description: '', description_en: '',
  tags: [], image_url: '', project_url: '', source_url: '',
  project_type: 'link', content: '', video_url: '',
  sort_order: 0, is_active: true
};

const emptyTool: Tool = {
  name: '', name_en: '', description: '', description_en: '',
  icon: '🔧', url: '', category: 'general', sort_order: 0, is_active: true
};

const emptySkill: Skill = {
  name: '', name_en: '', description: '', description_en: '',
  icon: 'code', progress: 80, sort_order: 0, is_active: true
};

// 带认证的 fetch 函数
const authFetch = async (url: string, options: RequestInit = {}) => {
  // 从 localStorage 获取 token
  const token = typeof localStorage !== 'undefined'
    ? localStorage.getItem('auth_token')
    : null;
  const headers = new Headers(options.headers as HeadersInit | undefined);
  
  // 如果有 token，添加到 Authorization header
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  
  return fetch(url, {
    ...options,
    headers,
  });
};

export default function AdminPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabType>('tools');
  const [projects, setProjects] = useState<Project[]>([]);
  const [tools, setTools] = useState<Tool[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [config, setConfig] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(false);
  const [orderChanged, setOrderChanged] = useState(false); // 追踪排序是否改变
  
  // 工作台配置
  const [workbenchTitle, setWorkbenchTitle] = useState('OPC 工作台');
  
  // 弹窗状态
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [toolDialogOpen, setToolDialogOpen] = useState(false);
  const [skillDialogOpen, setSkillDialogOpen] = useState(false);
  
  // 编辑中的数据
  const [editingProject, setEditingProject] = useState<Project>(emptyProject);
  const [editingTool, setEditingTool] = useState<Tool>(emptyTool);
  const [editingSkill, setEditingSkill] = useState<Skill>(emptySkill);
  
  // 内容编辑模式
  const [contentEditMode, setContentEditMode] = useState<'richtext' | 'markdown'>('richtext');
  
  // 登录状态
  const [checkingAuth, setCheckingAuth] = useState(true);

  // 检查登录状态 - 使用 localStorage
  useEffect(() => {
    const checkAuth = async () => {
      try {
        // 优先检查 localStorage
        const localToken = localStorage.getItem('auth_token');
        const localUser = localStorage.getItem('auth_user');
        
        if (localToken && localUser) {
          // 使用 localStorage 中的数据
          const user = JSON.parse(localUser);
          if (user.role !== 'admin') {
            router.push('/admin/login');
            return;
          }
          setCheckingAuth(false);
          loadAll();
          return;
        }
        
        // 如果 localStorage 没有，尝试检查 cookie
        const res = await fetch('/api/auth/check', {
          credentials: 'include',
        });
        const data = await res.json();
        
        if (!data.authenticated) {
          router.push('/admin/login');
          return;
        }

        // 检查是否是管理员
        if (data.user?.role !== 'admin') {
          router.push('/admin/login');
          return;
        }
        
        setCheckingAuth(false);
        loadAll();
      } catch (e) {
        console.error('CheckAuth error:', e);
        router.push('/admin/login');
      }
    };
    checkAuth();

  }, []);

  // ========== 拖拽排序 ==========
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setTools((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
      setOrderChanged(true);
    }
  };

  // 保存排序
  const saveToolsOrder = async () => {
    setLoading(true);
    try {
      const items = tools.map((tool, index) => ({
        id: tool.id!,
        sort_order: index,
      }));
      
      const res = await authFetch('/api/tools', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      });
      
      const json = await res.json();
      if (json.error) {
        alert('保存失败: ' + json.error);
      } else {
        alert('排序保存成功！');
        setOrderChanged(false);
      }
    } finally {
      setLoading(false);
    }
  };

  // 登出
  const handleLogout = async () => {
    // 清除 localStorage
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    
    // 清除 cookie
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    router.push('/admin/login');
  };

  const loadAll = async () => {
    const fetchOptions = { credentials: 'include' as RequestCredentials };
    const [projRes, toolRes, skillRes, configRes] = await Promise.all([
      fetch('/api/projects', fetchOptions),
      fetch('/api/tools', fetchOptions),
      fetch('/api/skills', fetchOptions),
      fetch('/api/config', fetchOptions),
    ]);
    
    const [projJson, toolJson, skillJson, configJson] = await Promise.all([
      projRes.json(),
      toolRes.json(),
      skillRes.json(),
      configRes.json(),
    ]);
    
    if (projJson.data) setProjects(projJson.data);
    if (toolJson.data) setTools(toolJson.data);
    if (skillJson.data) setSkills(skillJson.data);
    if (configJson.data) setConfig(configJson.data);
    
    // 加载工作台标题配置
    if (configJson.data?.workbench_title) {
      setWorkbenchTitle(configJson.data.workbench_title as string);
    }
  };

  // ========== 项目操作 ==========
  const openNewProject = () => {
    setEditingProject(emptyProject);
    setProjectDialogOpen(true);
  };

  const openEditProject = (project: Project) => {
    setEditingProject({ ...project });
    setProjectDialogOpen(true);
  };

  const saveProject = async () => {
    if (!editingProject.title) {
      alert('请填写项目标题');
      return;
    }
    setLoading(true);
    try {
      const method = editingProject.id ? 'PUT' : 'POST';
      const res = await authFetch('/api/projects', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingProject),
      });
      const json = await res.json();
      if (json.error) {
        alert('保存失败: ' + json.error);
      } else {
        setProjectDialogOpen(false);
        loadAll();
      }
    } finally {
      setLoading(false);
    }
  };

  const deleteProject = async (id: number) => {
    if (!confirm('确定要删除这个项目吗？')) return;
    try {
      const res = await authFetch(`/api/projects?id=${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.error) {
        alert('删除失败: ' + json.error);
        return;
      }
      loadAll();
    } catch (e) {
      alert('删除失败，请重试');
    }
  };

  // ========== 工具操作 ==========
  const openNewTool = () => {
    setEditingTool(emptyTool);
    setToolDialogOpen(true);
  };

  const openEditTool = (tool: Tool) => {
    setEditingTool({ ...tool });
    setToolDialogOpen(true);
  };

  const saveTool = async () => {
    if (!editingTool.name || !editingTool.url) {
      alert('请填写工具名称和链接');
      return;
    }
    setLoading(true);
    try {
      const method = editingTool.id ? 'PUT' : 'POST';
      const res = await authFetch('/api/tools', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingTool),
      });
      const json = await res.json();
      if (json.error) {
        alert('保存失败: ' + json.error);
      } else {
        setToolDialogOpen(false);
        loadAll();
      }
    } finally {
      setLoading(false);
    }
  };

  const deleteTool = async (id: number) => {
    if (!confirm('确定要删除这个工具吗？')) return;
    try {
      const res = await authFetch(`/api/tools?id=${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.error) {
        alert('删除失败: ' + json.error);
        return;
      }
      loadAll();
    } catch (e) {
      alert('删除失败，请重试');
    }
  };

  // ========== 技能操作 ==========
  const openNewSkill = () => {
    setEditingSkill(emptySkill);
    setSkillDialogOpen(true);
  };

  const openEditSkill = (skill: Skill) => {
    setEditingSkill({ ...skill });
    setSkillDialogOpen(true);
  };

  const saveSkill = async () => {
    if (!editingSkill.name) {
      alert('请填写技能名称');
      return;
    }
    setLoading(true);
    try {
      const method = editingSkill.id ? 'PUT' : 'POST';
      const res = await authFetch('/api/skills', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingSkill),
      });
      const json = await res.json();
      if (json.error) {
        alert('保存失败: ' + json.error);
      } else {
        setSkillDialogOpen(false);
        loadAll();
      }
    } finally {
      setLoading(false);
    }
  };

  const deleteSkill = async (id: number) => {
    if (!confirm('确定要删除这个技能吗？')) return;
    await authFetch(`/api/skills?id=${id}`, { method: 'DELETE' });
    loadAll();
  };

  // ========== 配置操作 ==========
  const [heroConfig, setHeroConfig] = useState({
    name: '', title: '', subtitle: '', description: ''
  });
  
  // 统计数据配置
  const [statsConfig, setStatsConfig] = useState({
    projects: { value: 30, suffix: '+' },
    clients: { value: 50, suffix: '+' },
    experience: { value: 5, suffix: '年' },
    articles: { value: 100, suffix: '+' },
  });
  
  // 联系方式配置
  const [contactConfig, setContactConfig] = useState({
    email: '',
    wechat: '',
    github: '',
    blog: '',
  });

  useEffect(() => {
    // Hero 配置
    const hero = config.hero as Record<string, string> | undefined;
    if (hero) {
      setHeroConfig({
        name: hero.name || '',
        title: hero.title || '',
        subtitle: hero.subtitle || '',
        description: hero.description || '',
      });
    }
    
    // 统计数据配置
    const stats = config.stats as Record<string, { value: number; suffix: string }> | undefined;
    if (stats) {
      setStatsConfig({
        projects: stats.projects || { value: 30, suffix: '+' },
        clients: stats.clients || { value: 50, suffix: '+' },
        experience: stats.experience || { value: 5, suffix: '年' },
        articles: stats.articles || { value: 100, suffix: '+' },
      });
    }
    
    // 联系方式配置
    const contact = config.contact as Record<string, string> | undefined;
    if (contact) {
      setContactConfig({
        email: contact.email || '',
        wechat: contact.wechat || '',
        github: contact.github || '',
        blog: contact.blog || '',
      });
    }
  }, [config]);

  const saveHeroConfig = async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'hero', value: heroConfig }),
      });
      const json = await res.json();
      if (json.error) {
        alert('保存失败: ' + json.error);
      } else {
        alert('Hero 配置保存成功！');
        loadAll();
      }
    } finally {
      setLoading(false);
    }
  };
  
  const saveStatsConfig = async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'stats', value: statsConfig }),
      });
      const json = await res.json();
      if (json.error) {
        alert('保存失败: ' + json.error);
      } else {
        alert('统计数据配置保存成功！');
        loadAll();
      }
    } finally {
      setLoading(false);
    }
  };
  
  const saveContactConfig = async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'contact', value: contactConfig }),
      });
      const json = await res.json();
      if (json.error) {
        alert('保存失败: ' + json.error);
      } else {
        alert('联系方式配置保存成功！');
        loadAll();
      }
    } finally {
      setLoading(false);
    }
  };

  const saveWorkbenchConfig = async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'workbench_title', value: workbenchTitle }),
      });
      const json = await res.json();
      if (json.error) {
        alert('保存失败: ' + json.error);
      } else {
        alert('工作台标题保存成功！');
        loadAll();
      }
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { key: 'tools' as TabType, label: '工具中心', icon: Wrench, count: tools.length },
    { key: 'projects' as TabType, label: '项目案例', icon: Code2, count: projects.length },
    { key: 'skills' as TabType, label: '技能展示', icon: Star, count: skills.length },
    { key: 'config' as TabType, label: '全局配置', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-secondary/20">
      {/* 检查登录状态中 */}
      {checkingAuth ? (
        <div className="min-h-screen flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <span className="text-muted-foreground">验证登录状态...</span>
          </div>
        </div>
      ) : (
        <>
          {/* 顶部导航 */}
          <header className="bg-card border-b border-border sticky top-0 z-50">
            <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <Link href="/" className="flex items-center gap-2 text-primary hover:opacity-80">
                  <ArrowLeft className="w-4 h-4" />
                  <span className="text-sm">返回首页</span>
                </Link>
                <div className="w-px h-4 bg-border" />
                <h1 className="text-lg font-semibold">OPC 工作台管理</h1>
              </div>
              <Button variant="ghost" size="sm" onClick={handleLogout} className="gap-2 text-muted-foreground hover:text-foreground">
                <LogOut className="w-4 h-4" />
                退出登录
              </Button>
            </div>
          </header>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* 标签导航 */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          {tabs.map((tab) => (
            <Button
              key={tab.key}
              variant={activeTab === tab.key ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveTab(tab.key)}
              className="gap-2"
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              {tab.count !== undefined && (
                <Badge variant="secondary" className="ml-1">{tab.count}</Badge>
              )}
            </Button>
          ))}
        </div>

        {/* ========== 项目管理 ========== */}
        {activeTab === 'projects' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold">项目案例</h2>
              <Button size="sm" className="gap-2" onClick={openNewProject}>
                <Plus className="w-4 h-4" />
                新增项目
              </Button>
            </div>
            {projects.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="py-12 text-center text-muted-foreground">
                  <Code2 className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>暂无项目，点击上方按钮添加</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {projects.map((project) => (
                  <Card key={project.id} className="group">
                    <CardContent className="p-4">
                      <div className="flex items-start gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-medium">{project.title}</h3>
                            {project.title_en && <span className="text-sm text-muted-foreground">({project.title_en})</span>}
                            <Badge variant="outline" className="text-xs">
                              {project.project_type === 'link' ? '🔗 网站' : 
                               project.project_type === 'miniprogram' ? '📱 小程序' :
                               project.project_type === 'video' ? '🎬 视频' :
                               project.project_type === 'markdown' ? '📝 文档' : '🔗 网站'}
                            </Badge>
                            <Badge variant={project.is_active ? 'default' : 'secondary'} className={project.is_active ? 'bg-green-500/10 text-green-600' : ''}>
                              {project.is_active ? '展示中' : '已隐藏'}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{project.description}</p>
                          <div className="flex flex-wrap gap-1 mb-2">
                            {(project.tags || []).map((tag, i) => (
                              <Badge key={i} variant="outline" className="text-xs">{tag}</Badge>
                            ))}
                          </div>
                          {project.project_url && (
                            <a href={project.project_url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1">
                              <ExternalLink className="w-3 h-3" />
                              {project.project_url}
                            </a>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" variant="ghost" onClick={() => openEditProject(project)}>
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button size="sm" variant="ghost" className="text-red-500 hover:text-red-600" onClick={() => deleteProject(project.id!)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========== 工具管理 ========== */}
        {activeTab === 'tools' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-semibold">工具中心</h2>
                {orderChanged && (
                  <Button size="sm" variant="default" className="gap-2" onClick={saveToolsOrder} disabled={loading}>
                    <Save className="w-4 h-4" />
                    保存排序
                  </Button>
                )}
              </div>
              <Button size="sm" className="gap-2" onClick={openNewTool}>
                <Plus className="w-4 h-4" />
                新增工具
              </Button>
            </div>
            {tools.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="py-12 text-center text-muted-foreground">
                  <Wrench className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>暂无工具，点击上方按钮添加</p>
                </CardContent>
              </Card>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  💡 拖拽左侧手柄可调整工具顺序，调整后请点击「保存排序」按钮
                </p>
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={tools.map(t => t.id!)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {tools.map((tool) => (
                        <SortableToolCard
                          key={tool.id}
                          tool={tool}
                          onEdit={openEditTool}
                          onDelete={deleteTool}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              </>
            )}
          </div>
        )}

        {/* ========== 技能管理 ========== */}
        {activeTab === 'skills' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold">技能展示</h2>
              <Button size="sm" className="gap-2" onClick={openNewSkill}>
                <Plus className="w-4 h-4" />
                新增技能
              </Button>
            </div>
            {skills.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="py-12 text-center text-muted-foreground">
                  <Star className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>暂无技能，点击上方按钮添加</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {skills.map((skill) => (
                  <Card key={skill.id}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">{skill.icon}</span>
                          <div>
                            <h3 className="font-medium">{skill.name}</h3>
                            {skill.name_en && <span className="text-xs text-muted-foreground">{skill.name_en}</span>}
                          </div>
                        </div>
                        <div className="flex gap-1">
                          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => openEditSkill(skill)}>
                            <Pencil className="w-3 h-3" />
                          </Button>
                          <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-red-500" onClick={() => deleteSkill(skill.id!)}>
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">{skill.description}</p>
                      <div className="h-2 bg-secondary rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${skill.progress}%` }} />
                      </div>
                      <div className="text-xs text-muted-foreground mt-1 text-right">{skill.progress}%</div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========== 全局配置 ========== */}
        {activeTab === 'config' && (
          <div className="space-y-6">
            <h2 className="text-xl font-semibold">全局配置</h2>

            {/* 工作台配置 */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">工作台配置</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label>工作台标题</Label>
                  <Input 
                    value={workbenchTitle} 
                    onChange={(e) => setWorkbenchTitle(e.target.value)} 
                    placeholder="输入工作台标题，如：OPC 工作台"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    设置工作台顶部显示的标题名称
                  </p>
                </div>
                <Button onClick={saveWorkbenchConfig} disabled={loading}>
                  {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  保存工作台配置
                </Button>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Hero 区域配置</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>名字</Label>
                    <Input value={heroConfig.name} onChange={(e) => setHeroConfig({ ...heroConfig, name: e.target.value })} placeholder="OPC" />
                  </div>
                  <div>
                    <Label>职位</Label>
                    <Input value={heroConfig.title} onChange={(e) => setHeroConfig({ ...heroConfig, title: e.target.value })} placeholder="独立开发者" />
                  </div>
                </div>
                <div>
                  <Label>副标题</Label>
                  <Input value={heroConfig.subtitle} onChange={(e) => setHeroConfig({ ...heroConfig, subtitle: e.target.value })} placeholder="专注小程序开发 · 个人自媒体" />
                </div>
                <div>
                  <Label>简介</Label>
                  <Textarea value={heroConfig.description} onChange={(e) => setHeroConfig({ ...heroConfig, description: e.target.value })} rows={2} placeholder="将创意转化为产品，用代码实现价值" />
                </div>
                <Button onClick={saveHeroConfig} disabled={loading}>
                  {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  保存 Hero 配置
                </Button>
              </CardContent>
            </Card>
            
            {/* 统计数据配置 */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">统计数据配置</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>项目交付数量</Label>
                    <div className="flex gap-2">
                      <Input 
                        type="number" 
                        value={statsConfig.projects.value} 
                        onChange={(e) => setStatsConfig({ 
                          ...statsConfig, 
                          projects: { ...statsConfig.projects, value: parseInt(e.target.value) || 0 } 
                        })} 
                        className="flex-1"
                      />
                      <Input 
                        value={statsConfig.projects.suffix} 
                        onChange={(e) => setStatsConfig({ 
                          ...statsConfig, 
                          projects: { ...statsConfig.projects, suffix: e.target.value } 
                        })} 
                        placeholder="+" 
                        className="w-20"
                      />
                    </div>
                  </div>
                  <div>
                    <Label>合作客户数量</Label>
                    <div className="flex gap-2">
                      <Input 
                        type="number" 
                        value={statsConfig.clients.value} 
                        onChange={(e) => setStatsConfig({ 
                          ...statsConfig, 
                          clients: { ...statsConfig.clients, value: parseInt(e.target.value) || 0 } 
                        })} 
                        className="flex-1"
                      />
                      <Input 
                        value={statsConfig.clients.suffix} 
                        onChange={(e) => setStatsConfig({ 
                          ...statsConfig, 
                          clients: { ...statsConfig.clients, suffix: e.target.value } 
                        })} 
                        placeholder="+" 
                        className="w-20"
                      />
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>开发经验</Label>
                    <div className="flex gap-2">
                      <Input 
                        type="number" 
                        value={statsConfig.experience.value} 
                        onChange={(e) => setStatsConfig({ 
                          ...statsConfig, 
                          experience: { ...statsConfig.experience, value: parseInt(e.target.value) || 0 } 
                        })} 
                        className="flex-1"
                      />
                      <Input 
                        value={statsConfig.experience.suffix} 
                        onChange={(e) => setStatsConfig({ 
                          ...statsConfig, 
                          experience: { ...statsConfig.experience, suffix: e.target.value } 
                        })} 
                        placeholder="年" 
                        className="w-20"
                      />
                    </div>
                  </div>
                  <div>
                    <Label>技术文章数量</Label>
                    <div className="flex gap-2">
                      <Input 
                        type="number" 
                        value={statsConfig.articles.value} 
                        onChange={(e) => setStatsConfig({ 
                          ...statsConfig, 
                          articles: { ...statsConfig.articles, value: parseInt(e.target.value) || 0 } 
                        })} 
                        className="flex-1"
                      />
                      <Input 
                        value={statsConfig.articles.suffix} 
                        onChange={(e) => setStatsConfig({ 
                          ...statsConfig, 
                          articles: { ...statsConfig.articles, suffix: e.target.value } 
                        })} 
                        placeholder="+" 
                        className="w-20"
                      />
                    </div>
                  </div>
                </div>
                <Button onClick={saveStatsConfig} disabled={loading}>
                  {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  保存统计数据
                </Button>
              </CardContent>
            </Card>
            
            {/* 联系方式配置 */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">联系方式配置</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>邮箱</Label>
                    <Input 
                      value={contactConfig.email} 
                      onChange={(e) => setContactConfig({ ...contactConfig, email: e.target.value })} 
                      placeholder="hello@example.com" 
                    />
                  </div>
                  <div>
                    <Label>微信</Label>
                    <Input 
                      value={contactConfig.wechat} 
                      onChange={(e) => setContactConfig({ ...contactConfig, wechat: e.target.value })} 
                      placeholder="WeChat_ID" 
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>GitHub</Label>
                    <Input 
                      value={contactConfig.github} 
                      onChange={(e) => setContactConfig({ ...contactConfig, github: e.target.value })} 
                      placeholder="github.com/yourname" 
                    />
                  </div>
                  <div>
                    <Label>技术博客</Label>
                    <Input 
                      value={contactConfig.blog} 
                      onChange={(e) => setContactConfig({ ...contactConfig, blog: e.target.value })} 
                      placeholder="blog.example.com" 
                    />
                  </div>
                </div>
                <Button onClick={saveContactConfig} disabled={loading}>
                  {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  保存联系方式
                </Button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* ========== 项目编辑弹窗 ========== */}
      <Dialog open={projectDialogOpen} onOpenChange={setProjectDialogOpen}>
        <DialogContent className="max-w-5xl max-h-[95vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingProject.id ? '编辑项目' : '新增项目'}</DialogTitle>
            <DialogDescription>填写项目信息，支持中英双语、富文本编辑和图片上传</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>标题 (中文) *</Label>
                <Input value={editingProject.title} onChange={(e) => setEditingProject({ ...editingProject, title: e.target.value })} />
              </div>
              <div>
                <Label>标题 (英文)</Label>
                <Input value={editingProject.title_en} onChange={(e) => setEditingProject({ ...editingProject, title_en: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>描述 (中文)</Label>
              <Textarea value={editingProject.description} onChange={(e) => setEditingProject({ ...editingProject, description: e.target.value })} rows={2} />
            </div>
            <div>
              <Label>描述 (英文)</Label>
              <Textarea value={editingProject.description_en} onChange={(e) => setEditingProject({ ...editingProject, description_en: e.target.value })} rows={2} />
            </div>
            <div>
              <Label>技术标签 (逗号分隔)</Label>
              <Input 
                value={(editingProject.tags || []).join(', ')} 
                onChange={(e) => setEditingProject({ ...editingProject, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) })} 
                placeholder="React, Next.js, TypeScript"
              />
            </div>
            
            {/* 项目类型选择 */}
            <div>
              <Label>项目类型</Label>
              <div className="grid grid-cols-4 gap-2 mt-2">
                {[
                  { value: 'link', label: '网站链接', icon: '🔗' },
                  { value: 'miniprogram', label: '小程序', icon: '📱' },
                  { value: 'video', label: '视频介绍', icon: '🎬' },
                  { value: 'markdown', label: '文档说明', icon: '📝' },
                ].map((type) => (
                  <button
                    key={type.value}
                    type="button"
                    className={`p-3 rounded-lg border text-center transition-all ${
                      editingProject.project_type === type.value
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border hover:border-primary/50'
                    }`}
                    onClick={() => setEditingProject({ ...editingProject, project_type: type.value })}
                  >
                    <div className="text-xl mb-1">{type.icon}</div>
                    <div className="text-xs">{type.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* 根据类型显示不同字段 */}
            {editingProject.project_type === 'link' && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>项目链接</Label>
                  <Input value={editingProject.project_url} onChange={(e) => setEditingProject({ ...editingProject, project_url: e.target.value })} placeholder="https://" />
                </div>
                <div>
                  <Label>源码链接</Label>
                  <Input value={editingProject.source_url} onChange={(e) => setEditingProject({ ...editingProject, source_url: e.target.value })} placeholder="https://github.com/" />
                </div>
              </div>
            )}

            {editingProject.project_type === 'video' && (
              <div>
                <Label>视频链接 (支持 B 站)</Label>
                <Input 
                  value={editingProject.video_url} 
                  onChange={(e) => setEditingProject({ ...editingProject, video_url: e.target.value })} 
                  placeholder="https://www.bilibili.com/video/BV..." 
                />
                <p className="text-xs text-muted-foreground mt-1">支持 B 站视频链接，将自动嵌入播放器</p>
              </div>
            )}

            {(editingProject.project_type === 'markdown' || editingProject.project_type === 'miniprogram' || editingProject.project_type === 'video') && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label>详细内容</Label>
                  <div className="flex items-center gap-1 p-1 bg-muted rounded-lg">
                    <button
                      type="button"
                      className={`px-3 py-1 text-xs rounded-md transition-all ${
                        contentEditMode === 'richtext' 
                          ? 'bg-background text-foreground shadow-sm' 
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                      onClick={() => setContentEditMode('richtext')}
                    >
                      富文本
                    </button>
                    <button
                      type="button"
                      className={`px-3 py-1 text-xs rounded-md transition-all ${
                        contentEditMode === 'markdown' 
                          ? 'bg-background text-foreground shadow-sm' 
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                      onClick={() => setContentEditMode('markdown')}
                    >
                      Markdown
                    </button>
                  </div>
                </div>
                
                {contentEditMode === 'richtext' ? (
                  <RichTextEditor
                    value={editingProject.content || ''}
                    onChange={(html) => setEditingProject({ ...editingProject, content: html })}
                    placeholder="开始编辑内容，支持图片上传、链接、表格等..."
                  />
                ) : (
                  <div className="space-y-2">
                    <Textarea 
                      value={editingProject.content || ''}
                      onChange={(e) => setEditingProject({ ...editingProject, content: e.target.value })} 
                      rows={12} 
                      placeholder="支持 Markdown 语法...

# 标题 1
## 标题 2
### 标题 3

**粗体** *斜体* ~~删除线~~

- 无序列表
- 项目 2

1. 有序列表
2. 项目 2

[链接文字](https://example.com)

![图片描述](https://example.com/image.png)

> 引用内容

`行内代码`

\`\`\`javascript
// 代码块
console.log('Hello World');
\`\`\`

| 表头 | 表头 |
|------|------|
| 内容 | 内容 |
"
                      className="font-mono text-sm"
                    />
                    <p className="text-xs text-muted-foreground">
                      💡 Markdown 模式支持标准语法，图片可使用 `![描述](图片URL)` 格式插入
                    </p>
                  </div>
                )}
              </div>
            )}

            {editingProject.project_type === 'miniprogram' && (
              <div className="p-3 bg-primary/5 rounded-lg border border-primary/20">
                <p className="text-sm text-muted-foreground">
                  💡 小程序类型项目无法在网页直接演示，请在「详细内容」中添加使用说明、二维码图片等内容。
                </p>
              </div>
            )}

            <div>
              <Label>封面图片</Label>
              <div className="flex gap-2 mt-1">
                <Input 
                  value={editingProject.image_url} 
                  onChange={(e) => setEditingProject({ ...editingProject, image_url: e.target.value })} 
                  placeholder="https://example.com/image.png 或上传本地图片" 
                  className="flex-1"
                />
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    
                    // 验证文件大小
                    if (file.size > 5 * 1024 * 1024) {
                      alert('文件大小不能超过 5MB');
                      return;
                    }
                    
                    try {
                      const formData = new FormData();
                      formData.append('file', file);
                      
                      const response = await fetch('/api/upload', {
                        method: 'POST',
                        body: formData,
                      });
                      
                      const data = await response.json();
                      if (data.success && data.url) {
                        setEditingProject({ ...editingProject, image_url: data.url });
                      } else {
                        throw new Error(data.error || '上传失败');
                      }
                    } catch (error) {
                      console.error('图片上传失败:', error);
                      alert('图片上传失败，请重试');
                    }
                    
                    // 清空 input
                    e.target.value = '';
                  }}
                  className="hidden"
                  id="cover-image-upload"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => document.getElementById('cover-image-upload')?.click()}
                >
                  上传
                </Button>
              </div>
              {editingProject.image_url && (
                <div className="mt-2 relative inline-block">
                  <img 
                    src={editingProject.image_url} 
                    alt="封面预览" 
                    className="h-24 w-auto rounded border border-border object-cover"
                  />
                  <button
                    type="button"
                    className="absolute -top-2 -right-2 w-5 h-5 bg-destructive text-destructive-foreground rounded-full text-xs flex items-center justify-center hover:bg-destructive/80"
                    onClick={() => setEditingProject({ ...editingProject, image_url: '' })}
                  >
                    ×
                  </button>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>排序</Label>
                <Input type="number" value={editingProject.sort_order} onChange={(e) => setEditingProject({ ...editingProject, sort_order: parseInt(e.target.value) || 0 })} />
              </div>
              <div className="flex items-center gap-2 pt-6">
                <Switch checked={editingProject.is_active} onCheckedChange={(checked) => setEditingProject({ ...editingProject, is_active: checked })} />
                <Label>展示在首页</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setProjectDialogOpen(false)}>取消</Button>
            <Button onClick={saveProject} disabled={loading}>
              {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========== 工具编辑弹窗 ========== */}
      <Dialog open={toolDialogOpen} onOpenChange={setToolDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingTool.id ? '编辑工具' : '新增工具'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>名称 (中文) *</Label>
                <Input value={editingTool.name} onChange={(e) => setEditingTool({ ...editingTool, name: e.target.value })} />
              </div>
              <div>
                <Label>名称 (英文)</Label>
                <Input value={editingTool.name_en} onChange={(e) => setEditingTool({ ...editingTool, name_en: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>链接 *</Label>
              <Input value={editingTool.url} onChange={(e) => setEditingTool({ ...editingTool, url: e.target.value })} placeholder="https://" />
            </div>
            <IconPicker 
              value={editingTool.icon} 
              onChange={(icon) => setEditingTool({ ...editingTool, icon })} 
              label="图标"
            />
            <div>
              <Label>描述</Label>
              <Textarea value={editingTool.description} onChange={(e) => setEditingTool({ ...editingTool, description: e.target.value })} rows={2} />
            </div>
            <div>
              <Label>分类</Label>
              <Input value={editingTool.category} onChange={(e) => setEditingTool({ ...editingTool, category: e.target.value })} placeholder="general" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToolDialogOpen(false)}>取消</Button>
            <Button onClick={saveTool} disabled={loading}>
              {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========== 技能编辑弹窗 ========== */}
      <Dialog open={skillDialogOpen} onOpenChange={setSkillDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingSkill.id ? '编辑技能' : '新增技能'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>名称 (中文) *</Label>
                <Input value={editingSkill.name} onChange={(e) => setEditingSkill({ ...editingSkill, name: e.target.value })} />
              </div>
              <div>
                <Label>名称 (英文)</Label>
                <Input value={editingSkill.name_en} onChange={(e) => setEditingSkill({ ...editingSkill, name_en: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>描述</Label>
              <Textarea value={editingSkill.description} onChange={(e) => setEditingSkill({ ...editingSkill, description: e.target.value })} rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>图标名称</Label>
                <Input value={editingSkill.icon} onChange={(e) => setEditingSkill({ ...editingSkill, icon: e.target.value })} placeholder="code" />
                <p className="text-xs text-muted-foreground mt-1">可选: smartphone, code, layers, lightbulb, megaphone, palette</p>
              </div>
              <div>
                <Label>进度 (%)</Label>
                <Input type="number" value={editingSkill.progress} onChange={(e) => setEditingSkill({ ...editingSkill, progress: parseInt(e.target.value) || 80 })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSkillDialogOpen(false)}>取消</Button>
            <Button onClick={saveSkill} disabled={loading}>
              {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
        </>
      )}
    </div>
  );
}
