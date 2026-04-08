'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ChevronLeft } from 'lucide-react';
import { JsonFormatterTool } from '@/components/tools/json-formatter-tool';

export default function JsonFormatterPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" size="icon">
                <ChevronLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">JSON 格式化工具</h1>
              <p className="text-sm text-muted-foreground mt-1">
                JSON 格式化、美化、压缩、转义处理
              </p>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <JsonFormatterTool />

        {/* Usage Tips */}
        <div className="mt-8 p-4 bg-muted/30 rounded-lg">
          <h3 className="font-medium mb-2">使用技巧</h3>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• <strong>美化格式</strong>：将压缩的 JSON 格式化为易读的多行格式</li>
            <li>• <strong>压缩</strong>：移除所有空白字符，最小化 JSON 体积</li>
            <li>• <strong>转义</strong>：将 JSON 转换为字符串格式，用于嵌入代码或传输</li>
            <li>• <strong>反转义</strong>：将转义的字符串还原为 JSON 格式</li>
            <li>• <strong>键名排序</strong>：按键名字母顺序重新排序 JSON 对象</li>
            <li>• <strong>自动美化</strong>：粘贴有效 JSON 后自动美化格式</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
