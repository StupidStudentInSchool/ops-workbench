'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Mic, Square, Pause, Play, Loader2, Upload, WifiOff } from 'lucide-react';
import { authFetch } from '@/lib/auth-fetch';

interface AudioRecorderProps {
  meetingId: string;
  onRecordingComplete?: (audioUrl: string) => void;
  onTranscriptUpdate?: (text: string) => void;
}

interface TranscriptSegment {
  text: string;
  isFinal: boolean;
}

export function AudioRecorder({ meetingId, onRecordingComplete, onTranscriptUpdate }: AudioRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [duration, setDuration] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [transcriptSegments, setTranscriptSegments] = useState<TranscriptSegment[]>([]);
  const [interimText, setInterimText] = useState('');
  const [speechRecognitionError, setSpeechRecognitionError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  // Format duration as HH:MM:SS
  const formatDuration = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Initialize speech recognition for real-time transcription
  const initSpeechRecognition = useCallback(() => {
    if (typeof window === 'undefined') return null;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn('Speech recognition not supported in this browser');
      return null;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'zh-CN';

    recognition.onresult = (event) => {
      let interim = '';
      let final = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += transcript;
        } else {
          interim += transcript;
        }
      }

      if (final) {
        setTranscriptSegments(prev => [...prev, { text: final, isFinal: true }]);
        onTranscriptUpdate?.(final);
      }
      setInterimText(interim);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      // Handle different error types gracefully
      if (event.error === 'network') {
        // Network errors are common in restricted environments
        console.warn('Speech recognition network error - real-time preview unavailable');
        setSpeechRecognitionError('network');
      } else if (event.error === 'not-allowed') {
        console.warn('Speech recognition permission denied');
        setSpeechRecognitionError('permission');
      } else if (event.error === 'no-speech') {
        // This is normal when there's no speech, don't show as error
        return;
      } else {
        console.warn('Speech recognition error:', event.error);
        setSpeechRecognitionError(event.error);
      }
    };

    recognition.onstart = () => {
      setSpeechRecognitionError(null);
    };

    return recognition;
  }, [onTranscriptUpdate]);

  // Start recording
  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Initialize MediaRecorder
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus',
      });
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.start(1000); // Collect data every second
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      // Start timer
      timerRef.current = setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);

      // Start speech recognition
      const recognition = initSpeechRecognition();
      if (recognition) {
        recognition.start();
        recognitionRef.current = recognition;
      }

      setIsRecording(true);
      setIsPaused(false);
    } catch (error) {
      console.error('Failed to start recording:', error);
      alert('无法访问麦克风，请检查权限设置');
    }
  }, [initSpeechRecognition]);

  // Pause recording
  const pauseRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.pause();
      if (timerRef.current) clearInterval(timerRef.current);
      if (recognitionRef.current) recognitionRef.current.stop();
      setIsPaused(true);
    }
  }, [isRecording]);

  // Resume recording
  const resumeRecording = useCallback(() => {
    if (mediaRecorderRef.current && isPaused) {
      mediaRecorderRef.current.resume();
      timerRef.current = setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);
      if (recognitionRef.current) recognitionRef.current.start();
      setIsPaused(false);
    }
  }, [isPaused]);

  // Stop recording and upload
  const stopRecording = useCallback(async () => {
    if (!mediaRecorderRef.current) return;

    return new Promise<string>((resolve) => {
      mediaRecorderRef.current!.onstop = async () => {
        // Stop timer
        if (timerRef.current) clearInterval(timerRef.current);
        
        // Stop speech recognition
        if (recognitionRef.current) recognitionRef.current.stop();

        // Stop all tracks
        mediaRecorderRef.current!.stream.getTracks().forEach(track => track.stop());

        setIsRecording(false);
        setIsPaused(false);

        // Create audio blob
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        
        // Upload audio
        setIsUploading(true);
        try {
          const formData = new FormData();
          formData.append('file', audioBlob, `recording_${Date.now()}.webm`);
          formData.append('meetingId', meetingId);

          const response = await authFetch('/api/upload-audio', {
            method: 'POST',
            body: formData,
          });

          const result = await response.json();
          
          if (result.success) {
            onRecordingComplete?.(result.data.url);
            resolve(result.data.url);
          } else {
            throw new Error(result.error);
          }
        } catch (error) {
          console.error('Upload failed:', error);
          alert('音频上传失败');
          resolve('');
        } finally {
          setIsUploading(false);
        }
      };

      mediaRecorderRef.current!.stop();
    });
  }, [meetingId, onRecordingComplete]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      }
      if (recognitionRef.current) recognitionRef.current.stop();
    };
  }, []);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Mic className="w-5 h-5" />
          录音控制
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Recording status */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isRecording && (
              <Badge variant={isPaused ? 'secondary' : 'destructive'} className="animate-pulse">
                {isPaused ? '已暂停' : '录音中...'}
              </Badge>
            )}
            <span className="text-2xl font-mono font-bold">{formatDuration(duration)}</span>
          </div>
          {!isRecording && (
            <span className="text-xs text-muted-foreground">建议录音 10-30 秒</span>
          )}
        </div>

        {/* Control buttons */}
        <div className="flex gap-2">
          {!isRecording ? (
            <Button onClick={startRecording} className="flex-1" size="lg">
              <Mic className="w-4 h-4 mr-2" />
              开始录音
            </Button>
          ) : (
            <>
              {isPaused ? (
                <Button onClick={resumeRecording} variant="outline" className="flex-1">
                  <Play className="w-4 h-4 mr-2" />
                  继续
                </Button>
              ) : (
                <Button onClick={pauseRecording} variant="outline" className="flex-1">
                  <Pause className="w-4 h-4 mr-2" />
                  暂停
                </Button>
              )}
              <Button onClick={stopRecording} variant="destructive" className="flex-1">
                <Square className="w-4 h-4 mr-2" />
                结束录音
              </Button>
            </>
          )}
        </div>

        {/* Upload status */}
        {isUploading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" />
            <Upload className="w-4 h-4" />
            正在上传音频...
          </div>
        )}

        {/* Real-time transcript preview */}
        {(transcriptSegments.length > 0 || interimText) && (
          <div className="border-t pt-4">
            <p className="text-sm font-medium mb-2">实时转写预览</p>
            <div className="max-h-40 overflow-y-auto text-sm text-muted-foreground space-y-1">
              {transcriptSegments.map((segment, i) => (
                <p key={i}>{segment.text}</p>
              ))}
              {interimText && (
                <p className="text-primary/70 italic">{interimText}</p>
              )}
            </div>
          </div>
        )}

        {/* Speech recognition unavailable warning */}
        {speechRecognitionError === 'network' && isRecording && (
          <div className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-500 bg-amber-50 dark:bg-amber-950/20 p-3 rounded-lg">
            <WifiOff className="w-4 h-4 flex-shrink-0" />
            <span>
              实时转写预览不可用（网络限制），录音将正常保存，
              结束后可通过 ASR 服务进行完整转写
            </span>
          </div>
        )}

        {speechRecognitionError === 'permission' && isRecording && (
          <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
            <WifiOff className="w-4 h-4 flex-shrink-0" />
            <span>
              语音识别权限被拒绝，录音将正常保存
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
