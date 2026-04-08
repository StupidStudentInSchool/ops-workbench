'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  ArrowRightLeft, FileText, GitCompare, 
  Trash2, Copy, Check, ChevronDown, ChevronRight
} from 'lucide-react';
import * as Diff from 'diff';
import { cn } from '@/lib/utils';

type DiffMode = 'chars' | 'words' | 'lines' | 'sentences';
type ViewMode = 'side-by-side' | 'unified';

interface DiffStats {
  added: number;
  removed: number;
  unchanged: number;
}

export function TextDiffTool() {
  const [leftText, setLeftText] = useState('');
  const [rightText, setRightText] = useState('');
  const [diffMode, setDiffMode] = useState<DiffMode>('chars');
  const [viewMode, setViewMode] = useState<ViewMode>('side-by-side');
  const [expandedLines, setExpandedLines] = useState<Set<number>>(new Set());
  const [copied, setCopied] = useState<'left' | 'right' | null>(null);

  // Calculate diff based on mode
  const diffResult = useMemo(() => {
    if (!leftText && !rightText) return [];

    switch (diffMode) {
      case 'chars':
        return Diff.diffChars(leftText, rightText);
      case 'words':
        return Diff.diffWords(leftText, rightText);
      case 'lines':
        return Diff.diffLines(leftText, rightText);
      case 'sentences':
        return Diff.diffSentences(leftText, rightText);
      default:
        return Diff.diffChars(leftText, rightText);
    }
  }, [leftText, rightText, diffMode]);

  // Calculate stats
  const stats: DiffStats = useMemo(() => {
    let added = 0;
    let removed = 0;
    let unchanged = 0;

    diffResult.forEach(part => {
      const length = part.value.length;
      if (part.added) {
        added += length;
      } else if (part.removed) {
        removed += length;
      } else {
        unchanged += length;
      }
    });

    return { added, removed, unchanged };
  }, [diffResult]);

  // Copy to clipboard
  const copyToClipboard = useCallback((text: string, side: 'left' | 'right') => {
    navigator.clipboard.writeText(text);
    setCopied(side);
    setTimeout(() => setCopied(null), 2000);
  }, []);

  // Clear text
  const clearText = useCallback((side: 'left' | 'right') => {
    if (side === 'left') {
      setLeftText('');
    } else {
      setRightText('');
    }
  }, []);

  // Swap texts
  const swapTexts = useCallback(() => {
    const temp = leftText;
    setLeftText(rightText);
    setRightText(temp);
  }, [leftText, rightText]);

  // Toggle line expansion
  const toggleLine = (index: number) => {
    setExpandedLines(prev => {
      const newSet = new Set(prev);
      if (newSet.has(index)) {
        newSet.delete(index);
      } else {
        newSet.add(index);
      }
      return newSet;
    });
  };

  // Render diff part
  const renderDiffPart = (part: Diff.Change, index: number) => {
    const isExpanded = expandedLines.has(index);
    const shouldTruncate = part.value.length > 200;

    if (part.added) {
      return (
        <span
          key={index}
          className="bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200 px-0.5 rounded"
        >
          {shouldTruncate && !isExpanded 
            ? part.value.slice(0, 200) + '...'
            : part.value
          }
          {shouldTruncate && (
            <button
              onClick={() => toggleLine(index)}
              className="ml-1 text-green-600 dark:text-green-400 hover:underline text-xs"
            >
              {isExpanded ? '收起' : '展开'}
            </button>
          )}
        </span>
      );
    }
    if (part.removed) {
      return (
        <span
          key={index}
          className="bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 px-0.5 rounded line-through"
        >
          {shouldTruncate && !isExpanded 
            ? part.value.slice(0, 200) + '...'
            : part.value
          }
          {shouldTruncate && (
            <button
              onClick={() => toggleLine(index)}
              className="ml-1 text-red-600 dark:text-red-400 hover:underline text-xs"
            >
              {isExpanded ? '收起' : '展开'}
            </button>
          )}
        </span>
      );
    }
    return (
      <span key={index} className="text-muted-foreground">
        {part.value}
      </span>
    );
  };

  // Unified view render
  const renderUnifiedView = () => {
    return (
      <div className="font-mono text-sm whitespace-pre-wrap break-words p-4 bg-muted/30 rounded-lg min-h-[200px] max-h-[500px] overflow-auto">
        {diffResult.length > 0 ? (
          diffResult.map((part, index) => renderDiffPart(part, index))
        ) : (
          <span className="text-muted-foreground">请输入文本进行对比</span>
        )}
      </div>
    );
  };

  // Side-by-side view render
  const renderSideBySideView = () => {
    const leftParts: React.ReactNode[] = [];
    const rightParts: React.ReactNode[] = [];

    diffResult.forEach((part, index) => {
      if (part.added) {
        rightParts.push(renderDiffPart(part, index));
      } else if (part.removed) {
        leftParts.push(renderDiffPart(part, index));
      } else {
        leftParts.push(
          <span key={`left-${index}`} className="text-muted-foreground">
            {part.value}
          </span>
        );
        rightParts.push(
          <span key={`right-${index}`} className="text-muted-foreground">
            {part.value}
          </span>
        );
      }
    });

    return (
      <div className="grid grid-cols-2 gap-4">
        <div className="font-mono text-sm whitespace-pre-wrap break-words p-4 bg-muted/30 rounded-lg min-h-[200px] max-h-[500px] overflow-auto">
          {leftParts.length > 0 ? leftParts : <span className="text-muted-foreground">原始文本（左侧）</span>}
        </div>
        <div className="font-mono text-sm whitespace-pre-wrap break-words p-4 bg-muted/30 rounded-lg min-h-[200px] max-h-[500px] overflow-auto">
          {rightParts.length > 0 ? rightParts : <span className="text-muted-foreground">修改文本（右侧）</span>}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Input Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Left Text */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="w-4 h-4" />
                原始文本
              </CardTitle>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => copyToClipboard(leftText, 'left')}
                  disabled={!leftText}
                  title="复制"
                >
                  {copied === 'left' ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => clearText('left')}
                  disabled={!leftText}
                  title="清空"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Textarea
              value={leftText}
              onChange={(e) => setLeftText(e.target.value)}
              placeholder="粘贴或输入原始文本..."
              className="min-h-[200px] font-mono text-sm resize-y"
            />
            <div className="mt-2 text-xs text-muted-foreground text-right">
              {leftText.length.toLocaleString()} 字符 · {leftText.split('\n').length} 行
            </div>
          </CardContent>
        </Card>

        {/* Right Text */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="w-4 h-4" />
                对比文本
              </CardTitle>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => copyToClipboard(rightText, 'right')}
                  disabled={!rightText}
                  title="复制"
                >
                  {copied === 'right' ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => clearText('right')}
                  disabled={!rightText}
                  title="清空"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Textarea
              value={rightText}
              onChange={(e) => setRightText(e.target.value)}
              placeholder="粘贴或输入对比文本..."
              className="min-h-[200px] font-mono text-sm resize-y"
            />
            <div className="mt-2 text-xs text-muted-foreground text-right">
              {rightText.length.toLocaleString()} 字符 · {rightText.split('\n').length} 行
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">对比模式：</span>
          <Tabs value={diffMode} onValueChange={(v) => setDiffMode(v as DiffMode)}>
            <TabsList className="h-8">
              <TabsTrigger value="chars" className="text-xs px-3">字符</TabsTrigger>
              <TabsTrigger value="words" className="text-xs px-3">单词</TabsTrigger>
              <TabsTrigger value="lines" className="text-xs px-3">行</TabsTrigger>
              <TabsTrigger value="sentences" className="text-xs px-3">句子</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">视图：</span>
          <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
            <TabsList className="h-8">
              <TabsTrigger value="side-by-side" className="text-xs px-3">并排</TabsTrigger>
              <TabsTrigger value="unified" className="text-xs px-3">统一</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={swapTexts}
          disabled={!leftText && !rightText}
        >
          <ArrowRightLeft className="w-4 h-4 mr-1" />
          交换文本
        </Button>
      </div>

      {/* Stats */}
      {(leftText || rightText) && (
        <div className="flex flex-wrap gap-4">
          <Badge variant="outline" className="bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800">
            +{stats.added.toLocaleString()} 新增
          </Badge>
          <Badge variant="outline" className="bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800">
            -{stats.removed.toLocaleString()} 删除
          </Badge>
          <Badge variant="outline" className="text-muted-foreground">
            {stats.unchanged.toLocaleString()} 未变
          </Badge>
          <Badge variant="outline" className="text-muted-foreground">
            相似度: {leftText || rightText 
              ? Math.round((stats.unchanged / Math.max(leftText.length, rightText.length, 1)) * 100) 
              : 0}%
          </Badge>
        </div>
      )}

      {/* Diff Result */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <GitCompare className="w-4 h-4" />
            差异对比结果
          </CardTitle>
        </CardHeader>
        <CardContent>
          {viewMode === 'side-by-side' ? renderSideBySideView() : renderUnifiedView()}
        </CardContent>
      </Card>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <span className="w-4 h-4 bg-green-100 dark:bg-green-900/30 rounded" />
          <span>新增内容</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-4 h-4 bg-red-100 dark:bg-red-900/30 rounded" />
          <span>删除内容</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-4 h-4 bg-muted/30 rounded" />
          <span>未变内容</span>
        </div>
      </div>
    </div>
  );
}
