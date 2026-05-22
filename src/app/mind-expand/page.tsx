'use client';

import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Sparkles,
  ChevronRight,
  RotateCcw,
  Copy,
  History,
  Loader2,
  Lightbulb,
  Plus,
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

export default function MindExpandPage() {
  const [rootKeyword, setRootKeyword] = useState('');
  const [nodes, setNodes] = useState<Map<string, MindNode>>(new Map());
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  // 生成唯一 ID
  const generateId = () => `node_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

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
      const response = await fetch('/api/mind-expand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword, count: 6 }),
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
              allExistingKeywords.add(kw); // 添加到已存在集合，防止同批重复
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
  }, []);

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
    // 保存到历史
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

  // 按层级渲染节点
  const renderNodes = (level: number, parentIds: string[] = []) => {
    const levelNodes = Array.from(nodes.values()).filter((n) => n.level === level);
    const filteredNodes =
      level === 0 ? levelNodes : levelNodes.filter((n) => parentIds.includes(n.parentId || ''));

    if (filteredNodes.length === 0) return null;

    return (
      <div className="space-y-2">
        {filteredNodes.map((node) => (
          <div key={node.id} className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              {/* 关键词标签 */}
              <Badge
                variant="outline"
                className={`cursor-pointer transition-all hover:border-primary ${
                  node.level === 0 ? 'text-base px-4 py-1.5 font-semibold' : ''
                }`}
              >
                {node.keyword}
              </Badge>

              {/* 发散按钮 */}
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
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
                {node.isExpanded ? '继续发散' : '发散'}
              </Button>

              {/* 子节点数量 */}
              {node.children.length > 0 && (
                <span className="text-xs text-muted-foreground">
                  ({node.children.length}个子节点)
                </span>
              )}
            </div>

            {/* 子节点树 */}
            {node.children.length > 0 && (
              <div className="ml-6 border-l-2 border-border pl-4">
                {renderNodes(level + 1, [node.id])}
              </div>
            )}
          </div>
        ))}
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
        <div className="mb-4 flex items-center justify-between">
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
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportKeywords}>
              <Copy className="mr-2 h-4 w-4" />
              导出全部
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowHistory(!showHistory)}
            >
              <History className="mr-2 h-4 w-4" />
              历史 ({history.length})
            </Button>
            <Button variant="outline" size="sm" onClick={reset}>
              <RotateCcw className="mr-2 h-4 w-4" />
              重新开始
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

      {/* 发散树 */}
      {nodes.size > 0 && (
        <Card>
          <CardContent className="p-6">
            <ScrollArea className="h-[500px]">
              <div className="space-y-4">{renderNodes(0)}</div>
            </ScrollArea>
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
                <li>3. 点击任意关键词旁的「发散」按钮继续深入</li>
                <li>4. 已发散的关键词可以点击「继续发散」追加更多</li>
                <li>5. 随时导出所有关键词或查看历史记录</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
