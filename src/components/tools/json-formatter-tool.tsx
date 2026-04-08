'use client';

import React, { useState, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { 
  Sparkles, Minimize2, Copy, Check, Trash2, 
  FileJson, Braces, AlertCircle, CheckCircle,
  ArrowUpDown
} from 'lucide-react';
import { cn } from '@/lib/utils';

type FormatMode = 'beautify' | 'minify' | 'escape' | 'unescape';

interface JsonStats {
  keys: number;
  depth: number;
  size: number;
  valid: boolean;
}

export function JsonFormatterTool() {
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<'input' | 'output' | null>(null);
  const [indentSize, setIndentSize] = useState(2);
  const [sortKeys, setSortKeys] = useState(false);

  // Parse and validate JSON
  const jsonStats: JsonStats | null = useMemo(() => {
    if (!inputText.trim()) return null;
    
    try {
      const parsed = JSON.parse(inputText);
      const jsonString = JSON.stringify(parsed);
      
      // Count keys
      let keys = 0;
      let depth = 0;
      let maxDepth = 0;
      
      const countKeys = (obj: unknown, currentDepth: number) => {
        if (currentDepth > maxDepth) maxDepth = currentDepth;
        if (typeof obj === 'object' && obj !== null) {
          if (Array.isArray(obj)) {
            obj.forEach(item => countKeys(item, currentDepth + 1));
          } else {
            keys += Object.keys(obj).length;
            Object.values(obj).forEach(value => countKeys(value, currentDepth + 1));
          }
        }
      };
      countKeys(parsed, 0);
      
      return {
        keys,
        depth: maxDepth,
        size: jsonString.length,
        valid: true
      };
    } catch {
      return {
        keys: 0,
        depth: 0,
        size: inputText.length,
        valid: false
      };
    }
  }, [inputText]);

  // Format JSON
  const formatJson = useCallback((mode: FormatMode) => {
    setError(null);
    
    if (!inputText.trim()) {
      setError('请输入 JSON 文本');
      return;
    }

    try {
      const parsed = JSON.parse(inputText);
      
      switch (mode) {
        case 'beautify': {
          let result;
          if (sortKeys) {
            // Sort keys recursively
            const sortObjectKeys = (obj: unknown): unknown => {
              if (typeof obj !== 'object' || obj === null) return obj;
              if (Array.isArray(obj)) return obj.map(sortObjectKeys);
              return Object.keys(obj).sort().reduce((acc, key) => {
                (acc as Record<string, unknown>)[key] = sortObjectKeys((obj as Record<string, unknown>)[key]);
                return acc;
              }, {} as Record<string, unknown>);
            };
            result = JSON.stringify(sortObjectKeys(parsed), null, indentSize);
          } else {
            result = JSON.stringify(parsed, null, indentSize);
          }
          setOutputText(result);
          break;
        }
        case 'minify': {
          setOutputText(JSON.stringify(parsed));
          break;
        }
        case 'escape': {
          // Convert JSON to escaped string
          const escaped = JSON.stringify(JSON.stringify(parsed));
          setOutputText(escaped.slice(1, -1)); // Remove outer quotes
          break;
        }
        case 'unescape': {
          // Try to unescape the string
          try {
            const unescaped = JSON.parse(`"${inputText}"`);
            setOutputText(unescaped);
          } catch {
            setError('无法解析转义字符串');
          }
          break;
        }
      }
    } catch (e) {
      if (mode === 'unescape') {
        try {
          // Try parsing as already valid JSON
          const parsed = JSON.parse(inputText);
          setOutputText(JSON.stringify(parsed, null, indentSize));
        } catch {
          setError('无效的 JSON 格式或转义字符串');
        }
      } else {
        setError('无效的 JSON 格式，请检查语法错误');
      }
    }
  }, [inputText, indentSize, sortKeys]);

  // Copy to clipboard
  const copyToClipboard = useCallback((text: string, side: 'input' | 'output') => {
    navigator.clipboard.writeText(text);
    setCopied(side);
    setTimeout(() => setCopied(null), 2000);
  }, []);

  // Clear text
  const clearAll = useCallback(() => {
    setInputText('');
    setOutputText('');
    setError(null);
  }, []);

  // Swap input and output
  const swapTexts = useCallback(() => {
    setInputText(outputText);
    setOutputText(inputText);
    setError(null);
  }, [inputText, outputText]);

  // Format on paste
  const handlePaste = useCallback((e: React.ClipboardEvent) => {
    const pastedText = e.clipboardData.getData('text');
    setTimeout(() => {
      if (pastedText.trim()) {
        try {
          JSON.parse(pastedText);
          // Auto beautify on valid JSON paste
          formatJson('beautify');
        } catch {
          // Not valid JSON, just leave as is
        }
      }
    }, 0);
  }, [formatJson]);

  return (
    <div className="space-y-6">
      {/* Controls */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Braces className="w-4 h-4" />
            格式化选项
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-6">
            {/* Format Buttons */}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="default"
                size="sm"
                onClick={() => formatJson('beautify')}
                disabled={!inputText.trim()}
                className="gap-1"
              >
                <Sparkles className="w-4 h-4" />
                美化格式
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => formatJson('minify')}
                disabled={!inputText.trim()}
                className="gap-1"
              >
                <Minimize2 className="w-4 h-4" />
                压缩
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => formatJson('escape')}
                disabled={!inputText.trim()}
                className="gap-1"
              >
                转义
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => formatJson('unescape')}
                disabled={!inputText.trim()}
                className="gap-1"
              >
                反转义
              </Button>
            </div>

            {/* Indent Size */}
            <div className="flex items-center gap-3">
              <Label className="text-sm whitespace-nowrap">缩进空格：</Label>
              <div className="flex items-center gap-2">
                <Slider
                  value={[indentSize]}
                  onValueChange={([v]) => setIndentSize(v)}
                  min={1}
                  max={8}
                  step={1}
                  className="w-24"
                />
                <Badge variant="outline" className="w-6 justify-center">
                  {indentSize}
                </Badge>
              </div>
            </div>

            {/* Sort Keys */}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="sortKeys"
                checked={sortKeys}
                onChange={(e) => setSortKeys(e.target.checked)}
                className="rounded border-input"
              />
              <Label htmlFor="sortKeys" className="text-sm cursor-pointer">
                键名排序
              </Label>
            </div>

            {/* Utility Buttons */}
            <div className="flex gap-2 ml-auto">
              <Button
                variant="outline"
                size="sm"
                onClick={swapTexts}
                disabled={!outputText.trim()}
                className="gap-1"
              >
                <ArrowUpDown className="w-4 h-4" />
                交换
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAll}
                disabled={!inputText.trim() && !outputText.trim()}
                className="gap-1 text-destructive hover:text-destructive"
              >
                <Trash2 className="w-4 h-4" />
                清空
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      {jsonStats && (
        <div className="flex flex-wrap gap-3">
          <Badge 
            variant="outline" 
            className={cn(
              "gap-1",
              jsonStats.valid 
                ? "bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800" 
                : "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800"
            )}
          >
            {jsonStats.valid ? (
              <>
                <CheckCircle className="w-3 h-3" />
                有效 JSON
              </>
            ) : (
              <>
                <AlertCircle className="w-3 h-3" />
                无效 JSON
              </>
            )}
          </Badge>
          {jsonStats.valid && (
            <>
              <Badge variant="outline" className="text-muted-foreground">
                {jsonStats.keys.toLocaleString()} 个键
              </Badge>
              <Badge variant="outline" className="text-muted-foreground">
                嵌套深度 {jsonStats.depth}
              </Badge>
              <Badge variant="outline" className="text-muted-foreground">
                {jsonStats.size.toLocaleString()} 字符
              </Badge>
            </>
          )}
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-2 text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {/* Input/Output Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Input */}
        <Card className="flex flex-col">
          <CardHeader className="pb-3 flex-shrink-0">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <FileJson className="w-4 h-4" />
                输入
              </CardTitle>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => copyToClipboard(inputText, 'input')}
                disabled={!inputText}
                title="复制"
              >
                {copied === 'input' ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
            <Textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onPaste={handlePaste}
              placeholder="粘贴或输入 JSON 文本..."
              className="flex-1 min-h-[300px] font-mono text-sm resize-none"
            />
            <div className="mt-2 text-xs text-muted-foreground flex justify-between">
              <span>粘贴 JSON 可自动美化</span>
              <span>{inputText.length.toLocaleString()} 字符</span>
            </div>
          </CardContent>
        </Card>

        {/* Output */}
        <Card className="flex flex-col">
          <CardHeader className="pb-3 flex-shrink-0">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                输出
              </CardTitle>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => copyToClipboard(outputText, 'output')}
                disabled={!outputText}
                title="复制"
              >
                {copied === 'output' ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
            <Textarea
              value={outputText}
              onChange={(e) => setOutputText(e.target.value)}
              placeholder="格式化结果..."
              className="flex-1 min-h-[300px] font-mono text-sm resize-none"
              readOnly
            />
            <div className="mt-2 text-xs text-muted-foreground text-right">
              {outputText.length.toLocaleString()} 字符
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
