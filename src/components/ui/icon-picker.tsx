'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronUp, Image as ImageIcon } from 'lucide-react';

// 内置图标列表（分类）
const iconCategories = {
  '常用': ['🔧', '⚙️', '🛠️', '📱', '💻', '🖥️', '📊', '📈', '📁', '📂'],
  '开发': ['👨‍💻', '👩‍💻', '🧑‍💻', '⌨️', '🖥️', '💾', '🔌', '🔗', '📡', '🔍'],
  '设计': ['🎨', '🖌️', '🖼️', '📐', '✏️', '📝', '📄', '📃', '📋', '📑'],
  '社交': ['💬', '📧', '📨', '📩', '📤', '📥', '📪', '📫', '📬', '📭'],
  '媒体': ['🎬', '🎵', '🎶', '📸', '📷', '🎥', '📺', '📻', '🎧', '🎤'],
  '其他': ['⭐', '🔥', '💡', '🎯', '🚀', '✨', '💫', '🌟', '📌', '🔖'],
};

interface IconPickerProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}

export function IconPicker({ value, onChange, label = '图标' }: IconPickerProps) {
  const [showPicker, setShowPicker] = useState(false);
  const [customMode, setCustomMode] = useState(false);

  // 判断当前值是否是图片URL
  const isImageUrl = value.startsWith('http://') || value.startsWith('https://') || value.startsWith('/');

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 text-xs"
          onClick={() => setCustomMode(!customMode)}
        >
          {customMode ? '选择内置图标' : '自定义图标'}
        </Button>
      </div>

      {/* 当前选中的图标预览 */}
      <div className="flex items-center gap-3">
        <div 
          className="w-12 h-12 rounded-lg border border-border flex items-center justify-center bg-secondary/50 text-2xl overflow-hidden"
          onClick={() => setShowPicker(!showPicker)}
        >
          {isImageUrl ? (
            <img src={value} alt="icon" className="w-8 h-8 object-contain" />
          ) : value ? (
            <span>{value}</span>
          ) : (
            <ImageIcon className="w-5 h-5 text-muted-foreground" />
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1"
          onClick={() => setShowPicker(!showPicker)}
        >
          {showPicker ? (
            <>
              <ChevronUp className="w-4 h-4" />
              收起
            </>
          ) : (
            <>
              <ChevronDown className="w-4 h-4" />
              选择图标
            </>
          )}
        </Button>
      </div>

      {/* 自定义输入模式 */}
      {customMode && (
        <div className="space-y-2 pt-2">
          <Input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="输入 emoji 或图片URL (支持 http/https/本地路径)"
          />
          <p className="text-xs text-muted-foreground">
            支持：emoji表情、图片URL（http/https）、本地图片路径（/icons/xxx.png）
          </p>
        </div>
      )}

      {/* 图标选择器 */}
      {showPicker && !customMode && (
        <div className="border border-border rounded-lg p-3 space-y-3 bg-card">
          {Object.entries(iconCategories).map(([category, icons]) => (
            <div key={category}>
              <div className="text-xs text-muted-foreground mb-2 font-medium">{category}</div>
              <div className="flex flex-wrap gap-1">
                {icons.map((icon) => (
                  <button
                    key={icon}
                    type="button"
                    className={`w-9 h-9 rounded-lg flex items-center justify-center text-xl transition-all hover:bg-primary/10 ${
                      value === icon ? 'bg-primary/20 ring-2 ring-primary/50' : 'bg-secondary/50'
                    }`}
                    onClick={() => {
                      onChange(icon);
                      setShowPicker(false);
                    }}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
