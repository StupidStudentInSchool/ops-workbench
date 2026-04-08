'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { TextDiffTool } from '@/components/tools/text-diff-tool';

export default function TextDiffPage() {
  const [showBack] = useState(true);

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            {showBack && (
              <Link href="/">
                <Button variant="ghost" size="icon">
                  <ChevronLeft className="w-5 h-5" />
                </Button>
              </Link>
            )}
            <div>
              <h1 className="text-2xl font-bold">文本差异对比</h1>
              <p className="text-sm text-muted-foreground mt-1">
                快速识别两个文本之间的格式和微小差异
              </p>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <TextDiffTool />

        {/* Usage Tips */}
        <div className="mt-8 p-4 bg-muted/30 rounded-lg">
          <h3 className="font-medium mb-2">使用技巧</h3>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• <strong>字符模式</strong>：适合对比短文本、代码片段的精确差异</li>
            <li>• <strong>单词模式</strong>：适合对比英文文章、文档的词汇变化</li>
            <li>• <strong>行模式</strong>：适合对比代码、配置文件的行级变化</li>
            <li>• <strong>句子模式</strong>：适合对比长文章的段落变化</li>
            <li>• <strong>并排视图</strong>：左右对照，直观显示差异位置</li>
            <li>• <strong>统一视图</strong>：合并显示，类似 Git diff 格式</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
