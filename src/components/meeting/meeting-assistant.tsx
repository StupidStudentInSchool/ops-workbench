'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Mic, Clock, Users, Loader2, 
  Trash2, Download, ChevronLeft
} from 'lucide-react';
import { AudioRecorder } from './audio-recorder';
import { AudioPlayer } from './audio-player';
import { cn } from '@/lib/utils';
import { authFetch } from '@/lib/auth-fetch';

interface TranscriptSegment {
  speaker: string;
  text: string;
  start_time: number;
  end_time: number;
}

interface Meeting {
  id: string;
  title: string;
  date: string;
  duration: number;
  audio_url: string | null;
  transcript: TranscriptSegment[];
  raw_transcript: string | null;
  summary: string | null;
  topics: Array<{ topic: string; points: string[] }>;
  action_items: Array<{ task: string; assignee?: string; due_date?: string; status: string }>;
  participants: string[];
  tags: string[];
  status: string;
  created_at: string;
  updated_at: string;
}

interface MeetingAssistantProps {
  onBack?: () => void;
}

export function MeetingAssistant({ onBack }: MeetingAssistantProps) {
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [title, setTitle] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState<string>('');
  const [currentPlayTime, setCurrentPlayTime] = useState(0); // Current audio playback time in ms
  const [activeTab, setActiveTab] = useState('record');
  
  const transcriptRef = useRef<HTMLDivElement>(null);

  // Fetch meetings list
  const fetchMeetings = useCallback(async () => {
    try {
      const response = await authFetch('/api/meeting?limit=20');
      const result = await response.json();
      if (result.data) {
        setMeetings(result.data);
      }
    } catch (error) {
      console.error('Failed to fetch meetings:', error);
    }
  }, []);

  useEffect(() => {
    fetchMeetings();
  }, [fetchMeetings]);

  // Create new meeting
  const createMeeting = useCallback(async () => {
    try {
      const response = await authFetch('/api/meeting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title || '未命名会议' }),
      });
      const result = await response.json();
      if (result.data) {
        setMeeting(result.data);
        setActiveTab('record');
      }
    } catch (error) {
      console.error('Failed to create meeting:', error);
    }
  }, [title]);

  // Handle recording complete
  const handleRecordingComplete = useCallback(async (audioUrl: string) => {
    if (!meeting) return;
    
    setIsProcessing(true);
    
    try {
      // Step 1: Transcribe
      setProcessingStep('正在转写音频...');
      const transcribeResponse = await authFetch(`/api/meeting/${meeting.id}/transcribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audio_url: audioUrl }),
      });
      const transcribeResult = await transcribeResponse.json();
      
      if (!transcribeResult.success) {
        // 解析 ASR 错误信息，提供更好的用户提示
        const errorMsg = transcribeResult.error || '';
        let userMessage = '转写失败，请检查音频文件是否有效';
        
        if (errorMsg.includes('no valid speech') || errorMsg.includes('silence')) {
          userMessage = '音频中没有检测到语音内容。请确保：\n1. 麦克风正常工作\n2. 录音时有说话声音\n3. 环境不是过于安静';
        } else if (errorMsg.includes('format') || errorMsg.includes('type')) {
          userMessage = '音频格式不支持。请尝试使用 Chrome 浏览器重新录音。';
        }
        
        throw new Error(userMessage);
      }

      // Check if transcript is empty
      if (!transcribeResult.data?.transcript || transcribeResult.data.transcript.length === 0) {
        throw new Error('转写结果为空，可能是音频中没有检测到语音或音频格式不支持');
      }

      // Step 2: Speaker diarization
      setProcessingStep('正在识别说话者...');
      const diarizeResponse = await authFetch(`/api/meeting/${meeting.id}/diarize`, {
        method: 'POST',
      });
      const diarizeResult = await diarizeResponse.json();
      
      if (!diarizeResult.success) {
        // If diarization fails, still try to generate summary with basic transcript
        console.warn('Diarization failed, continuing with basic transcript:', diarizeResult.error);
      }

      // Step 3: Generate summary
      setProcessingStep('正在生成会议纪要...');
      const summarizeResponse = await authFetch(`/api/meeting/${meeting.id}/summarize`, {
        method: 'POST',
      });
      const summarizeResult = await summarizeResponse.json();
      
      if (!summarizeResult.success) {
        // If summary fails, still show the transcript
        console.warn('Summary generation failed:', summarizeResult.error);
        if (summarizeResult.error_code === 'NO_TRANSCRIPT') {
          throw new Error(summarizeResult.error);
        }
      }

      // Refresh meeting data
      const meetingResponse = await authFetch(`/api/meeting/${meeting.id}`);
      const meetingResult = await meetingResponse.json();
      if (meetingResult.data) {
        setMeeting(meetingResult.data);
      }
      
      setActiveTab('summary');
    } catch (error) {
      console.error('Processing failed:', error);
      alert(error instanceof Error ? error.message : '处理失败');
    } finally {
      setIsProcessing(false);
      setProcessingStep('');
      fetchMeetings();
    }
  }, [meeting, fetchMeetings]);

  // Load existing meeting
  const loadMeeting = useCallback(async (id: string) => {
    try {
      const response = await authFetch(`/api/meeting/${id}`);
      const result = await response.json();
      if (result.data) {
        setMeeting(result.data);
        setTitle(result.data.title);
        setActiveTab(result.data.status === 'completed' ? 'summary' : 'record');
      }
    } catch (error) {
      console.error('Failed to load meeting:', error);
    }
  }, []);

  // Delete meeting
  const deleteMeeting = useCallback(async (id: string) => {
    if (!confirm('确定要删除这个会议记录吗？')) return;
    
    try {
      await authFetch(`/api/meeting/${id}`, { method: 'DELETE' });
      setMeetings(prev => prev.filter(m => m.id !== id));
      if (meeting?.id === id) {
        setMeeting(null);
        setTitle('');
      }
    } catch (error) {
      console.error('Failed to delete meeting:', error);
    }
  }, [meeting]);

  // Format time
  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  // Format date
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Export as markdown
  const exportMarkdown = useCallback(() => {
    if (!meeting) return;
    
    const md = `# ${meeting.title}

**日期**: ${formatDate(meeting.date)}
**时长**: ${Math.floor(meeting.duration / 60)} 分钟
**参与者**: ${meeting.participants.join(', ') || '未识别'}

---

## 会议纪要

${meeting.summary || '暂无纪要'}

---

## 待办事项

${meeting.action_items.map(item => `- [ ] ${item.task}${item.assignee ? ` (${item.assignee})` : ''}${item.due_date ? ` - 截止: ${item.due_date}` : ''}`).join('\n') || '暂无待办事项'}

---

## 转写记录

${meeting.transcript.map(t => `**${t.speaker}** [${formatTime(t.start_time)}]: ${t.text}`).join('\n\n')}
`;

    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${meeting.title}_${new Date(meeting.date).toISOString().split('T')[0]}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [meeting]);

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-3">
          {onBack && (
            <Button variant="ghost" size="icon" onClick={onBack}>
              <ChevronLeft className="w-5 h-5" />
            </Button>
          )}
          <h2 className="text-xl font-semibold">会议纪要助手</h2>
        </div>
        {meeting && (
          <div className="flex items-center gap-2">
            <Badge variant={meeting.status === 'completed' ? 'default' : 'secondary'}>
              {meeting.status === 'completed' ? '已完成' : 
               meeting.status === 'transcribing' ? '转写中' : 
               meeting.status === 'transcribed' ? '已转写' : '草稿'}
            </Badge>
            <Button variant="outline" size="sm" onClick={exportMarkdown} disabled={!meeting.summary}>
              <Download className="w-4 h-4 mr-1" />
              导出
            </Button>
          </div>
        )}
      </div>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar - Meeting list */}
        <div className="w-64 border-r p-4 overflow-y-auto">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium">历史会议</h3>
            <Button size="sm" onClick={() => { setMeeting(null); setTitle(''); }}>
              新建
            </Button>
          </div>
          <div className="space-y-2">
            {meetings.map(m => (
              <button
                key={m.id}
                onClick={() => loadMeeting(m.id)}
                className={cn(
                  "w-full text-left p-2 rounded-lg border transition-colors",
                  meeting?.id === m.id 
                    ? "bg-primary/10 border-primary" 
                    : "hover:bg-muted border-transparent"
                )}
              >
                <div className="font-medium truncate text-sm">{m.title}</div>
                <div className="text-xs text-muted-foreground mt-1">
                  {formatDate(m.date)}
                </div>
              </button>
            ))}
            {meetings.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                暂无会议记录
              </p>
            )}
          </div>
        </div>

        {/* Main area */}
        <div className="flex-1 overflow-y-auto p-4">
          {!meeting ? (
            // New meeting form
            <Card className="max-w-md mx-auto">
              <CardHeader>
                <CardTitle>创建新会议</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">会议标题</label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="输入会议标题..."
                  />
                </div>
                <Button onClick={createMeeting} className="w-full">
                  <Mic className="w-4 h-4 mr-2" />
                  开始录音
                </Button>
              </CardContent>
            </Card>
          ) : (
            // Meeting content
            <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
              <TabsList className="grid w-full grid-cols-3 mb-4">
                <TabsTrigger value="record">录音</TabsTrigger>
                <TabsTrigger value="transcript">转写内容</TabsTrigger>
                <TabsTrigger value="summary">会议纪要</TabsTrigger>
              </TabsList>

              {/* Recording tab */}
              <TabsContent value="record" className="flex-1">
                <div className="max-w-md mx-auto space-y-4">
                  <Card>
                    <CardContent className="pt-4">
                      <div className="flex items-center gap-2 mb-4">
                        <Input
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="会议标题"
                          className="flex-1"
                        />
                        <Button 
                          size="icon" 
                          variant="ghost"
                          onClick={() => deleteMeeting(meeting.id)}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                  
                  {/* Audio Player - show when audio exists */}
                  {meeting.audio_url && (
                    <AudioPlayer 
                      audioUrl={meeting.audio_url}
                      onTimeUpdate={setCurrentPlayTime}
                    />
                  )}

                  <AudioRecorder
                    meetingId={meeting.id}
                    onRecordingComplete={handleRecordingComplete}
                  />

                  {isProcessing && (
                    <Card>
                      <CardContent className="pt-4">
                        <div className="flex items-center gap-3">
                          <Loader2 className="w-5 h-5 animate-spin text-primary" />
                          <span>{processingStep}</span>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </TabsContent>

              {/* Transcript tab */}
              <TabsContent value="transcript" className="flex-1 overflow-hidden flex flex-col gap-4">
                  {/* Audio Player */}
                  {meeting.audio_url && (
                    <AudioPlayer 
                      audioUrl={meeting.audio_url}
                      onTimeUpdate={setCurrentPlayTime}
                    />
                  )}
                
                <Card className="flex-1 flex flex-col min-h-0">
                  <CardHeader className="pb-3 flex-shrink-0">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">转写内容</CardTitle>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Clock className="w-4 h-4" />
                        {Math.floor(meeting.duration / 60)} 分钟
                      </div>
                    </div>
                    {meeting.participants.length > 0 && (
                      <div className="flex items-center gap-2 mt-2">
                        <Users className="w-4 h-4 text-muted-foreground" />
                        {meeting.participants.map((p, i) => (
                          <Badge key={i} variant="outline" className="text-xs">
                            {p}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </CardHeader>
                  <CardContent className="flex-1 overflow-hidden">
                    <div ref={transcriptRef} className="h-full overflow-y-auto space-y-3">
                      {meeting.transcript.length > 0 ? (
                        meeting.transcript.map((segment, i) => {
                          // Check if this segment is currently playing
                          const isPlaying = currentPlayTime >= segment.start_time && currentPlayTime < segment.end_time;
                          return (
                            <div 
                              key={i} 
                              className={cn(
                                "flex gap-3 p-2 rounded-lg transition-colors cursor-pointer",
                                isPlaying && "bg-primary/10 border border-primary/30"
                              )}
                              onClick={() => {
                                // Click to jump to this segment
                                if (meeting.audio_url) {
                                  setCurrentPlayTime(segment.start_time);
                                }
                              }}
                            >
                              <div className="flex-shrink-0 w-20">
                                <span className={cn(
                                  "text-xs",
                                  isPlaying ? "text-primary font-medium" : "text-muted-foreground"
                                )}>
                                  {formatTime(segment.start_time)}
                                </span>
                              </div>
                              <div className="flex-1">
                                <span className={cn(
                                  "font-medium text-sm",
                                  isPlaying ? "text-primary" : "text-primary"
                                )}>
                                  {segment.speaker}:
                                </span>
                                <p className={cn(
                                  "text-sm mt-0.5",
                                  isPlaying && "font-medium"
                                )}>{segment.text}</p>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-muted-foreground text-center py-8">
                          暂无转写内容，请先录音并转写
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Summary tab */}
              <TabsContent value="summary" className="flex-1 overflow-hidden">
                <Card className="h-full">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">会议纪要</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="max-h-[60vh] overflow-y-auto">
                      {meeting.summary ? (
                        <div className="prose prose-sm dark:prose-invert max-w-none">
                          <div dangerouslySetInnerHTML={{ __html: meeting.summary.replace(/\n/g, '<br/>') }} />
                        </div>
                      ) : (
                        <p className="text-muted-foreground text-center py-8">
                          暂无会议纪要，请先录音并转写
                        </p>
                      )}

                      {/* Action items */}
                      {meeting.action_items.length > 0 && (
                        <div className="mt-6 border-t pt-4">
                          <h4 className="font-medium mb-3">待办事项</h4>
                          <div className="space-y-2">
                            {meeting.action_items.map((item, i) => (
                              <div key={i} className="flex items-start gap-2 p-2 rounded-lg bg-muted/50">
                                <input type="checkbox" className="mt-1" />
                                <div className="flex-1">
                                  <p className="text-sm">{item.task}</p>
                                  <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                                    {item.assignee && <span>负责人: {item.assignee}</span>}
                                    {item.due_date && <span>截止: {item.due_date}</span>}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>
    </div>
  );
}
