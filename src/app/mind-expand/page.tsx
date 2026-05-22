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

  // 思维导图视图渲染
  const renderMindMapView = () => {
    const rootNode = Array.from(nodes.values()).find((n) => n.level === 0);
    if (!rootNode) return null;

    const renderNode = (nodeId: string, angle: number, radius: number, index: number, total: number) => {
      const node = nodes.get(nodeId);
      if (!node) return null;

      // 计算位置（放射状布局）
      const angleOffset = (2 * Math.PI) / total;
      const currentAngle = angle + angleOffset * index - Math.PI / 2;
      const x = 50 + radius * Math.cos(currentAngle);
      const y = 50 + radius * Math.sin(currentAngle);

      return (
        <div
          key={node.id}
          className="absolute transform -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${x}%`, top: `${y}%` }}
        >
          <div className="flex flex-col items-center gap-1">
            <Badge
              variant="outline"
              className={`${levelColors[node.level % levelColors.length]} px-2 py-0.5 text-xs font-medium cursor-pointer hover:scale-110 transition-transform`}
              onClick={() => handleNodeExpand(node.id)}
            >
              {node.isLoading ? (
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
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
          {/* 递归渲染子节点 */}
          {node.children.length > 0 && (
            <div className="absolute" style={{ left: 0, top: 0 }}>
              {node.children.map((childId, i) =>
                renderNode(childId, currentAngle, radius * 0.6, i, node.children.length)
              )}
            </div>
          )}
        </div>
      );
    };

    return (
      <div ref={canvasRef} className="relative w-full h-[500px] bg-muted/20 rounded-lg">
        {/* 中心节点 */}
        <div className="absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2">
          <Badge
            className="px-4 py-2 text-base font-bold bg-primary text-primary-foreground"
          >
            {rootNode.keyword}
          </Badge>
        </div>
        {/* 第一层子节点 */}
        {rootNode.children.map((childId, i) =>
          renderNode(childId, 0, 30, i, rootNode.children.length)
        )}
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
          </div>
        </CardContent>
      </Card>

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
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowHistory(!showHistory)}
            >
              <History className="mr-2 h-4 w-4" />
              历史
            </Button>
            <Button variant="outline" size="sm" onClick={reset}>
              <RotateCcw className="mr-2 h-4 w-4" />
              重置
            </Button>
          </div>
        </div>
      )}

      {/* 历史记录 */}
      {showHistory && history.length > 0 && (
        <Card className="mb-4">
          <CardContent className="p-4">
            <ScrollArea className="h-32">
              <div className="space-y-2">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex cursor-pointer items-center justify-between rounded-lg bg-muted/50 p-2 hover:bg-muted"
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
          </CardContent>
        </Card>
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
