'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Sparkles,
  RotateCcw,
  Copy,
  History,
  Loader2,
  Lightbulb,
  Plus,
  GitBranch,
  CircleDot,
  Maximize2,
  Minimize2,
  Move,
} from 'lucide-react';

interface MindNode {
  id: string;
  keyword: string;
  level: number;
  parentId: string | null;
  children: string[];
  isExpanded: boolean;
  isLoading: boolean;
}

// 节点位置接口
interface NodePosition {
  x: number;
  y: number;
}

interface HistoryItem {
  id: string;
  rootKeyword: string;
  totalKeywords: number;
  maxLevel: number;
  timestamp: string;
  nodes: MindNode[]; // 改用数组存储，便于序列化
}

type ViewMode = 'tree' | 'mindmap';

// 层级颜色
const levelColors = [
  'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/30 dark:text-amber-200 dark:border-amber-700',
  'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/30 dark:text-emerald-200 dark:border-emerald-700',
  'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-900/30 dark:text-sky-200 dark:border-sky-700',
  'bg-violet-100 text-violet-800 border-violet-300 dark:bg-violet-900/30 dark:text-violet-200 dark:border-violet-700',
  'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-900/30 dark:text-rose-200 dark:border-rose-700',
];

export default function MindExpandPage() {
  const [rootKeyword, setRootKeyword] = useState('');
  const [nodes, setNodes] = useState<Map<string, MindNode>>(new Map());
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('tree');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);
  const fullscreenRef = useRef<HTMLDivElement>(null);
  
  // 节点位置状态 - 用于拖拽
  const [nodePositions, setNodePositions] = useState<Map<string, NodePosition>>(new Map());
  const [draggingNode, setDraggingNode] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // 从 localStorage 加载历史记录
  useEffect(() => {
    try {
      const saved = localStorage.getItem('mind-expand-history');
      if (saved) {
        const parsed = JSON.parse(saved);
        setHistory(parsed);
      }
    } catch (e) {
      console.error('Failed to load history:', e);
    }
  }, []);

  // 保存历史记录到 localStorage
  const saveHistory = useCallback((newHistory: HistoryItem[]) => {
    try {
      localStorage.setItem('mind-expand-history', JSON.stringify(newHistory));
    } catch (e) {
      console.error('Failed to save history:', e);
    }
  }, []);

  // 生成唯一 ID
  const generateId = () => `node_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

  // 获取所有已存在的关键词
  const getExistingKeywords = useCallback((nodeMap: Map<string, MindNode>): string[] => {
    return Array.from(nodeMap.values()).map((n) => n.keyword);
  }, []);

  // 发散关键词
  const expandKeyword = useCallback(async (keyword: string, nodeId: string) => {
    setNodes((prev) => {
      const newNodes = new Map(prev);
      const node = newNodes.get(nodeId);
      if (node) {
        node.isLoading = true;
      }
      return newNodes;
    });

    try {
      // 获取已存在的所有关键词
      const existingKeywords = getExistingKeywords(nodes);

      const response = await fetch('/api/mind-expand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword, count: 6, existingKeywords }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let keywords: string[] = [];

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const text = decoder.decode(value);
          const lines = text.split('\n').filter((line) => line.startsWith('data:'));

          for (const line of lines) {
            const data = line.replace('data:', '').trim();
            if (data && data !== '[DONE]') {
              try {
                const parsed = JSON.parse(data);
                if (parsed.keyword) {
                  keywords.push(parsed.keyword);
                }
              } catch {}
            }
          }
        }
      }

      // 更新节点
      setNodes((prev) => {
        const newNodes = new Map(prev);
        const parentNode = newNodes.get(nodeId);
        if (parentNode) {
          parentNode.isLoading = false;
          parentNode.isExpanded = true;

          // 获取整个树中已存在的所有关键词，避免重复
          const allExistingKeywords = new Set(
            Array.from(newNodes.values()).map((n) => n.keyword)
          );

          // 添加新的子节点（过滤重复）
          keywords.forEach((kw) => {
            if (!allExistingKeywords.has(kw)) {
              const childId = generateId();
              newNodes.set(childId, {
                id: childId,
                keyword: kw,
                level: parentNode.level + 1,
                parentId: nodeId,
                children: [],
                isExpanded: false,
                isLoading: false,
              });
              parentNode.children.push(childId);
              allExistingKeywords.add(kw);
            }
          });
        }
        return newNodes;
      });
    } catch (error) {
      console.error('Expand error:', error);
      setNodes((prev) => {
        const newNodes = new Map(prev);
        const node = newNodes.get(nodeId);
        if (node) {
          node.isLoading = false;
        }
        return newNodes;
      });
    }
  }, [nodes, getExistingKeywords]);

  // 开始发散
  const startExpand = useCallback(() => {
    if (!rootKeyword.trim()) return;

    const rootId = generateId();
    const rootNode: MindNode = {
      id: rootId,
      keyword: rootKeyword.trim(),
      level: 0,
      parentId: null,
      children: [],
      isExpanded: false,
      isLoading: false,
    };

    setNodes(new Map([[rootId, rootNode]]));
    expandKeyword(rootKeyword.trim(), rootId);
  }, [rootKeyword, expandKeyword]);

  // 继续发散某个节点
  const handleNodeExpand = useCallback(
    (nodeId: string) => {
      const node = nodes.get(nodeId);
      if (node && !node.isLoading) {
        expandKeyword(node.keyword, nodeId);
      }
    },
    [nodes, expandKeyword]
  );

  // 重新开始
  const reset = useCallback(() => {
    if (nodes.size > 1) {
      const rootNode = Array.from(nodes.values()).find((n) => n.level === 0);
      if (rootNode) {
        const historyItem: HistoryItem = {
          id: generateId(),
          rootKeyword: rootNode.keyword,
          totalKeywords: nodes.size,
          maxLevel: Math.max(...Array.from(nodes.values()).map((n) => n.level)),
          timestamp: new Date().toISOString(),
          nodes: Array.from(nodes.values()), // 转换为数组
        };
        const newHistory = [historyItem, ...history].slice(0, 10);
        setHistory(newHistory);
        saveHistory(newHistory);
      }
    }
    setNodes(new Map());
    setRootKeyword('');
    setNodePositions(new Map());
  }, [nodes, history, saveHistory]);

  // 导出所有关键词
  const exportKeywords = useCallback(() => {
    const keywords = Array.from(nodes.values()).map((n) => n.keyword);
    navigator.clipboard.writeText(keywords.join('\n'));
  }, [nodes]);

  // 统计信息
  const stats = {
    total: nodes.size,
    maxLevel: nodes.size > 0 ? Math.max(...Array.from(nodes.values()).map((n) => n.level)) : 0,
    expanded: Array.from(nodes.values()).filter((n) => n.isExpanded).length,
  };

  // 树形视图渲染
  const renderTreeView = (level: number, parentIds: string[] = []) => {
    const levelNodes = Array.from(nodes.values()).filter((n) => n.level === level);
    const filteredNodes =
      level === 0 ? levelNodes : levelNodes.filter((n) => parentIds.includes(n.parentId || ''));

    if (filteredNodes.length === 0) return null;

    return (
      <div className="space-y-3">
        {filteredNodes.map((node) => (
          <div key={node.id} className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              {/* 关键词标签 */}
              <Badge
                variant="outline"
                className={`${levelColors[node.level % levelColors.length]} px-3 py-1 font-medium`}
              >
                {node.keyword}
              </Badge>

              {/* 发散按钮 */}
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs hover:bg-primary/10"
                onClick={() => handleNodeExpand(node.id)}
                disabled={node.isLoading}
              >
                {node.isLoading ? (
                  <Loader2 className="h-3 w-3 animate-spin mr-1" />
                ) : node.isExpanded ? (
                  <Plus className="h-3 w-3 mr-1" />
                ) : (
                  <Sparkles className="h-3 w-3 mr-1" />
                )}
                {node.isExpanded ? '继续' : '发散'}
              </Button>

              {/* 子节点数量 */}
              {node.children.length > 0 && (
                <span className="text-xs text-muted-foreground">
                  · {node.children.length}个
                </span>
              )}
            </div>

            {/* 子节点树 */}
            {node.children.length > 0 && (
              <div className="ml-4 border-l-2 border-primary/20 pl-4">
                {renderTreeView(level + 1, [node.id])}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  // 初始化节点位置
  const initializePositions = useCallback(() => {
    const rootNode = Array.from(nodes.values()).find((n) => n.level === 0);
    if (!rootNode) return;

    const newPositions = new Map<string, NodePosition>();
    const canvasWidth = canvasRef.current?.offsetWidth || 800;
    const canvasHeight = isFullscreen ? window.innerHeight * 0.8 : 500;
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;

    // 计算节点位置（极坐标转笛卡尔坐标）
    const calculatePositions = (
      nodeId: string,
      parentX: number,
      parentY: number,
      startAngle: number,
      radius: number,
      index: number,
      total: number
    ) => {
      const node = nodes.get(nodeId);
      if (!node) return;

      const angleOffset = (2 * Math.PI) / Math.max(total, 1);
      const currentAngle = startAngle + angleOffset * index - Math.PI / 2;
      const x = parentX + radius * Math.cos(currentAngle);
      const y = parentY + radius * Math.sin(currentAngle);

      newPositions.set(nodeId, { x, y });

      // 递归计算子节点位置
      if (node.children.length > 0) {
        const childRadius = radius * 0.6;
        node.children.forEach((childId, i) => {
          calculatePositions(childId, x, y, currentAngle - Math.PI / 3, childRadius, i, node.children.length);
        });
      }
    };

    // 根节点在中心
    newPositions.set(rootNode.id, { x: centerX, y: centerY });

    // 计算子节点位置
    const firstRadius = Math.min(canvasWidth, canvasHeight) * 0.25;
    rootNode.children.forEach((childId, i) => {
      calculatePositions(childId, centerX, centerY, 0, firstRadius, i, rootNode.children.length);
    });

    setNodePositions(newPositions);
  }, [nodes, isFullscreen]);

  // 当节点变化时初始化位置
  useEffect(() => {
    if (viewMode === 'mindmap' && nodes.size > 0) {
      // 只为新节点设置位置
      const newPositions = new Map(nodePositions);
      let needsInit = false;
      
      nodes.forEach((node, id) => {
        if (!newPositions.has(id)) {
          needsInit = true;
        }
      });
      
      if (needsInit || nodePositions.size === 0) {
        initializePositions();
      }
    }
  }, [nodes, viewMode, initializePositions, nodePositions]);

  // 拖拽开始
  const handleDragStart = (e: React.MouseEvent, nodeId: string) => {
    e.preventDefault();
    const pos = nodePositions.get(nodeId);
    if (!pos) return;
    
    setDraggingNode(nodeId);
    setDragOffset({ x: e.clientX - pos.x, y: e.clientY - pos.y });
  };

  // 拖拽移动
  useEffect(() => {
    if (!draggingNode) return;

    const handleMouseMove = (e: MouseEvent) => {
      setNodePositions(prev => {
        const newPositions = new Map(prev);
        const currentPos = newPositions.get(draggingNode);
        if (currentPos) {
          newPositions.set(draggingNode, {
            x: e.clientX - dragOffset.x,
            y: e.clientY - dragOffset.y
          });
        }
        return newPositions;
      });
    };

    const handleMouseUp = () => {
      setDraggingNode(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggingNode, dragOffset]);

  // 切换全屏
  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
    // 延迟重新计算位置
    setTimeout(() => initializePositions(), 100);
  };

  // 思维导图视图渲染 - 支持拖拽
  const renderMindMapView = () => {
    const rootNode = Array.from(nodes.values()).find((n) => n.level === 0);
    if (!rootNode) return null;

    // 生成连线
    const renderLines = (nodeId: string): React.ReactElement[] => {
      const node = nodes.get(nodeId);
      if (!node || node.children.length === 0) return [];

      const parentPos = nodePositions.get(nodeId);
      if (!parentPos) return [];

      const lines: React.ReactElement[] = [];
      node.children.forEach((childId) => {
        const childPos = nodePositions.get(childId);
        if (childPos) {
          lines.push(
            <line
              key={`line-${nodeId}-${childId}`}
              x1={parentPos.x}
              y1={parentPos.y}
              x2={childPos.x}
              y2={childPos.y}
              stroke="currentColor"
              strokeWidth="2"
              strokeOpacity="0.4"
              className="text-primary"
            />
          );
        }
        lines.push(...renderLines(childId));
      });
      return lines;
    };

    // 渲染节点
    const renderNode = (nodeId: string) => {
      const node = nodes.get(nodeId);
      const pos = nodePositions.get(nodeId);
      if (!node || !pos) return null;

      return (
        <div
          key={node.id}
          className={`absolute z-10 ${draggingNode === nodeId ? 'cursor-grabbing' : 'cursor-grab'}`}
          style={{ 
            left: pos.x, 
            top: pos.y,
            transform: 'translate(-50%, -50%)'
          }}
        >
          <div className="flex flex-col items-center gap-1">
            <Badge
              variant={node.level === 0 ? 'default' : 'outline'}
              className={`${
                node.level === 0
                  ? 'px-4 py-2 text-base font-bold bg-primary text-primary-foreground'
                  : `${levelColors[node.level % levelColors.length]} px-3 py-1 text-sm font-medium`
              } shadow-md hover:shadow-lg transition-shadow`}
              onMouseDown={(e) => handleDragStart(e, node.id)}
            >
              <div className="flex items-center gap-1">
                <Move className="h-3 w-3 opacity-50" />
                {node.isLoading ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Sparkles className="h-3 w-3 opacity-70" />
                )}
                <span>{node.keyword}</span>
              </div>
            </Badge>
            {/* 发散按钮 */}
            <Button
              variant="ghost"
              size="sm"
              className="h-5 px-2 text-[10px] bg-background/80 hover:bg-primary/10"
              onClick={() => handleNodeExpand(node.id)}
              disabled={node.isLoading}
            >
              {node.isExpanded ? '+ 继续发散' : '发散'}
            </Button>
            {/* 子节点数量提示 */}
            {node.children.length > 0 && (
              <span className="text-[10px] text-muted-foreground bg-background/50 px-1 rounded">
                {node.children.length}个子节点
              </span>
            )}
          </div>
        </div>
      );
    };

    // 递归获取所有节点 ID
    const getAllNodeIds = (nodeId: string): string[] => {
      const node = nodes.get(nodeId);
      if (!node) return [];
      return [nodeId, ...node.children.flatMap(getAllNodeIds)];
    };

    const allNodeIds = getAllNodeIds(rootNode.id);

    const containerStyle = isFullscreen 
      ? { width: '100%', height: '80vh' }
      : { width: '100%', height: '500px' };

    return (
      <div 
        ref={isFullscreen ? fullscreenRef : canvasRef} 
        className={`relative bg-muted/20 rounded-lg overflow-hidden transition-all duration-300 ${isFullscreen ? 'h-[80vh]' : 'h-[500px]'}`}
        style={containerStyle}
      >
        {/* 工具栏 */}
        <div className="absolute top-2 right-2 z-20 flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={initializePositions}
            className="bg-background/80"
          >
            <RotateCcw className="h-4 w-4 mr-1" />
            重置布局
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={toggleFullscreen}
            className="bg-background/80"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-4 w-4 mr-1" />
                缩小
              </>
            ) : (
              <>
                <Maximize2 className="h-4 w-4 mr-1" />
                放大
              </>
            )}
          </Button>
        </div>

        {/* 提示 */}
        <div className="absolute bottom-2 left-2 z-20 text-xs text-muted-foreground bg-background/50 px-2 py-1 rounded">
          💡 拖拽节点可调整位置
        </div>

        {/* SVG 连线层 */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          {renderLines(rootNode.id)}
        </svg>

        {/* 节点层 */}
        {allNodeIds.map((nodeId) => renderNode(nodeId))}
      </div>
    );
  };

  return (
    <div className="container mx-auto max-w-4xl p-6">
      <div className="mb-8 text-center">
        <h1 className="mb-2 text-3xl font-bold">思维发散工具</h1>
        <p className="text-muted-foreground">输入一个关键词，开始无限发散探索</p>
      </div>

      {/* 输入区域 */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="flex gap-2">
            <Input
              placeholder="输入起点关键词..."
              value={rootKeyword}
              onChange={(e) => setRootKeyword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && startExpand()}
              className="flex-1"
            />
            <Button onClick={startExpand} disabled={!rootKeyword.trim() || nodes.size > 0}>
              <Lightbulb className="mr-2 h-4 w-4" />
              开始发散
            </Button>
            {/* 历史记录入口 - 始终显示 */}
            <Button
              variant="outline"
              onClick={() => setShowHistory(!showHistory)}
              className={showHistory ? 'border-primary' : ''}
            >
              <History className="mr-2 h-4 w-4" />
              历史{history.length > 0 && ` (${history.length})`}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 历史记录面板 */}
      {showHistory && (
        <Card className="mb-4 border-primary/50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-medium flex items-center gap-2">
                <History className="h-4 w-4" />
                历史记录
              </h3>
              <Button variant="ghost" size="sm" onClick={() => setShowHistory(false)}>
                收起
              </Button>
            </div>
            {history.length === 0 ? (
              <div className="text-center text-muted-foreground py-6">
                暂无历史记录，开始发散后会自动保存
              </div>
            ) : (
              <ScrollArea className="h-40">
                <div className="space-y-2">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="flex cursor-pointer items-center justify-between rounded-lg bg-muted/50 p-3 hover:bg-muted transition-colors"
                      onClick={() => {
                        // 将数组转换回 Map
                        const nodeMap = new Map<string, MindNode>();
                        item.nodes.forEach((node) => {
                          nodeMap.set(node.id, node);
                        });
                        setNodes(nodeMap);
                        setRootKeyword(item.rootKeyword);
                        setShowHistory(false);
                      }}
                    >
                      <div>
                        <span className="font-medium">{item.rootKeyword}</span>
                        <span className="ml-2 text-sm text-muted-foreground">
                          {item.totalKeywords} 个关键词 · {item.maxLevel} 层
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {new Date(item.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      )}

      {/* 统计和操作栏 */}
      {nodes.size > 0 && (
        <div className="mb-4 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span>
              共 <strong className="text-foreground">{stats.total}</strong> 个关键词
            </span>
            <span>
              最深 <strong className="text-foreground">{stats.maxLevel}</strong> 层
            </span>
            <span>
              已展开 <strong className="text-foreground">{stats.expanded}</strong> 个
            </span>
          </div>
          <div className="flex gap-2 flex-wrap">
            {/* 视图切换 */}
            <div className="flex border rounded-md">
              <Button
                variant={viewMode === 'tree' ? 'default' : 'ghost'}
                size="sm"
                className="rounded-r-none"
                onClick={() => setViewMode('tree')}
              >
                <GitBranch className="h-4 w-4 mr-1" />
                树形
              </Button>
              <Button
                variant={viewMode === 'mindmap' ? 'default' : 'ghost'}
                size="sm"
                className="rounded-l-none"
                onClick={() => setViewMode('mindmap')}
              >
                <CircleDot className="h-4 w-4 mr-1" />
                导图
              </Button>
            </div>
            <Button variant="outline" size="sm" onClick={exportKeywords}>
              <Copy className="mr-2 h-4 w-4" />
              导出
            </Button>
            <Button variant="outline" size="sm" onClick={reset}>
              <RotateCcw className="mr-2 h-4 w-4" />
              重置
            </Button>
          </div>
        </div>
      )}

      {/* 发散视图 */}
      {nodes.size > 0 && (
        <Card>
          <CardContent className="p-6">
            {viewMode === 'tree' ? (
              <ScrollArea className="h-[500px]">
                <div className="space-y-4">{renderTreeView(0)}</div>
              </ScrollArea>
            ) : (
              renderMindMapView()
            )}
          </CardContent>
        </Card>
      )}

      {/* 使用说明 */}
      {nodes.size === 0 && (
        <Card className="bg-muted/30">
          <CardContent className="p-6">
            <div className="text-center text-muted-foreground">
              <Sparkles className="mx-auto mb-4 h-12 w-12 opacity-50" />
              <h3 className="mb-2 text-lg font-medium text-foreground">如何使用</h3>
              <ul className="mx-auto max-w-md space-y-2 text-left text-sm">
                <li>1. 在上方输入框中输入一个起点关键词</li>
                <li>2. 点击「开始发散」生成第一层关键词</li>
                <li>3. 点击关键词旁的「发散」按钮继续深入</li>
                <li>4. 已发散的节点可以点击「继续」追加更多</li>
                <li>5. 切换「树形/导图」查看不同视图</li>
                <li>6. 随时导出所有关键词或查看历史记录</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
