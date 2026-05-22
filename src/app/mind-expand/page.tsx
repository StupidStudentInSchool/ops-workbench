'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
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

interface HistoryItem {
  id: string;
  rootKeyword: string;
  totalKeywords: number;
  maxLevel: number;
  timestamp: Date;
  nodes: Map<string, MindNode>;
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
  const canvasRef = useRef<HTMLDivElement>(null);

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
          timestamp: new Date(),
          nodes: new Map(nodes),
        };
        setHistory((prev) => [historyItem, ...prev].slice(0, 10));
      }
    }
    setNodes(new Map());
    setRootKeyword('');
  }, [nodes]);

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

  // 思维导图视图渲染 - 带 SVG 连线
  const renderMindMapView = () => {
    const rootNode = Array.from(nodes.values()).find((n) => n.level === 0);
    if (!rootNode) return null;

    // 存储所有节点位置用于画线
    const nodePositions: Map<string, { x: number; y: number }> = new Map();

    // 计算节点位置
    const calculatePositions = (
      nodeId: string,
      centerX: number,
      centerY: number,
      startAngle: number,
      radius: number,
      index: number,
      total: number
    ) => {
      const node = nodes.get(nodeId);
      if (!node) return;

      const angleOffset = (2 * Math.PI) / total;
      const currentAngle = startAngle + angleOffset * index - Math.PI / 2;
      const x = centerX + radius * Math.cos(currentAngle);
      const y = centerY + radius * Math.sin(currentAngle);

      nodePositions.set(nodeId, { x, y });

      // 递归计算子节点位置
      if (node.children.length > 0) {
        node.children.forEach((childId, i) => {
          calculatePositions(childId, x, y, currentAngle - Math.PI / 4, radius * 0.5, i, node.children.length);
        });
      }
    };

    // 从中心开始计算
    const centerPos = { x: 50, y: 50 };
    nodePositions.set(rootNode.id, centerPos);

    rootNode.children.forEach((childId, i) => {
      calculatePositions(childId, 50, 50, 0, 35, i, rootNode.children.length);
    });

    // 生成连线
    const renderLines = (nodeId: string): JSX.Element[] => {
      const node = nodes.get(nodeId);
      if (!node || node.children.length === 0) return [];

      const parentPos = nodePositions.get(nodeId);
      if (!parentPos) return [];

      const lines: JSX.Element[] = [];
      node.children.forEach((childId) => {
        const childPos = nodePositions.get(childId);
        if (childPos) {
          lines.push(
            <line
              key={`line-${nodeId}-${childId}`}
              x1={`${parentPos.x}%`}
              y1={`${parentPos.y}%`}
              x2={`${childPos.x}%`}
              y2={`${childPos.y}%`}
              stroke="currentColor"
              strokeWidth="1.5"
              strokeOpacity="0.3"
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
          className="absolute transform -translate-x-1/2 -translate-y-1/2 z-10"
          style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
        >
          <div className="flex flex-col items-center gap-1">
            <Badge
              variant={node.level === 0 ? 'default' : 'outline'}
              className={`${
                node.level === 0
                  ? 'px-4 py-2 text-base font-bold bg-primary text-primary-foreground'
                  : `${levelColors[node.level % levelColors.length]} px-2 py-0.5 text-xs font-medium`
              } cursor-pointer hover:scale-110 transition-transform`}
              onClick={() => handleNodeExpand(node.id)}
            >
              {node.isLoading ? (
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
              ) : node.level === 0 ? (
                null
              ) : (
                <Sparkles className="h-3 w-3 mr-1" />
              )}
              {node.keyword}
            </Badge>
            {/* 子节点数量提示 */}
            {node.children.length > 0 && (
              <span className="text-[10px] text-muted-foreground">
                {node.children.length}个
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

    return (
      <div ref={canvasRef} className="relative w-full h-[500px] bg-muted/20 rounded-lg overflow-hidden">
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
                        setNodes(new Map(item.nodes));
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
                        {item.timestamp.toLocaleTimeString()}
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
