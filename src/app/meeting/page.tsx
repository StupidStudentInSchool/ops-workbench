'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { MeetingAssistant } from '@/components/meeting/meeting-assistant';
import { Loader2, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';

export default function MeetingPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading, user } = useAuth();

  // 会议纪要功能不需要强制登录，已登录用户会有更好的体验
  useEffect(() => {
    // 可以在这里添加可选的用户信息提示，但不需要强制登录
  }, [isAuthenticated, isLoading]);

  if (isLoading) {
    return (
      <div className="h-[calc(100vh-4rem)] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col">
      {/* 顶部导航栏 */}
      <header className="border-b bg-background px-4 py-3 flex items-center gap-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push('/')}
          className="gap-1"
        >
          <ArrowLeft className="w-4 h-4" />
          返回工作台
        </Button>
        <div className="flex-1">
          <h1 className="text-lg font-semibold">会议纪要</h1>
        </div>
        {isAuthenticated && user && (
          <span className="text-sm text-muted-foreground">
            欢迎，{user.name || '用户'}
          </span>
        )}
      </header>
      
      {/* 主内容区 */}
      <div className="flex-1 overflow-hidden">
        <MeetingAssistant />
      </div>
    </div>
  );
}
