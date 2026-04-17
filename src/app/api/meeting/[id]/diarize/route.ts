import { NextRequest, NextResponse } from 'next/server';
import { LLMClient, Config, HeaderUtils } from 'coze-coding-dev-sdk';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { extractAuth } from '@/lib/auth-helper';

// POST - Speaker diarization using LLM
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Verify authentication
  const auth = await extractAuth(request);
  if (!auth.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const client = getSupabaseClient();

  // Get meeting with transcript
  const { data: meeting, error: fetchError } = await client
    .from('meetings')
    .select('id, user_id, transcript, raw_transcript')
    .eq('id', id)
    .single();

  if (fetchError || !meeting) {
    return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
  }

  // Verify meeting belongs to current user
  if (meeting.user_id !== auth.userId) {
    return NextResponse.json({ error: 'Unauthorized access to this meeting' }, { status: 403 });
  }

  const transcript = meeting.transcript as Array<{ text: string; start_time: number; end_time: number; speaker?: string }>;
  
  if (!transcript || transcript.length === 0) {
    // Check if we have raw_transcript as fallback
    if (meeting.raw_transcript) {
      // Create transcript from raw text (split by sentences/periods)
      const rawText = meeting.raw_transcript;
      const sentences = rawText.split(/[。！？.!?]/).filter((s: string) => s.trim());
      const fallbackTranscript = sentences.map((text: string, index: number) => ({
        text: text.trim(),
        start_time: index * 5000, // Estimate 5 seconds per sentence
        end_time: (index + 1) * 5000,
        speaker: 'Speaker 1',
      }));
      
      if (fallbackTranscript.length > 0) {
        // Update meeting with fallback transcript and continue
        await client
          .from('meetings')
          .update({ transcript: fallbackTranscript })
          .eq('id', id);
        
        // Continue processing with fallback transcript
        const transcriptText = fallbackTranscript
          .map((u: { start_time: number; text: string }) => `[${formatTime(u.start_time)}] ${u.text}`)
          .join('\n');
        
        // Continue to LLM processing below...
        const config = new Config();
        const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
        const llmClient = new LLMClient(config, customHeaders);
        
        const prompt = `你是一个专业的会议记录分析助手。请分析以下会议转写内容，识别不同的说话者。

## 输入
转写内容（带时间戳）：
${transcriptText}

## 分析规则
1. 根据对话交互模式识别说话者：问答、接话、打断等
2. 根据称呼和语气识别说话者：如"你说得对"、"我同意你的观点"
3. 根据内容主题识别说话者：不同角色可能讨论不同话题
4. 自动识别说话者数量，可以是2个或更多人
5. 说话者命名为 "Speaker 1", "Speaker 2", "Speaker 3" 等

## 输出格式
返回 JSON 数组，每条记录包含：
- speaker: 说话者标识（如 "Speaker 1"）
- text: 说话内容
- start_time: 开始时间（毫秒）
- end_time: 结束时间（毫秒）

请只返回 JSON 数组，不要包含其他内容。确保 JSON 格式正确。`;

        const messages = [{ role: 'user' as const, content: prompt }];
        const response = await llmClient.invoke(messages, { temperature: 0.3 });
        
        let diarizedTranscript;
        try {
          const jsonMatch = response.content.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            diarizedTranscript = JSON.parse(jsonMatch[0]);
          } else {
            throw new Error('No valid JSON array found in response');
          }
        } catch {
          diarizedTranscript = fallbackTranscript;
        }
        
        const mergedTranscript = diarizedTranscript.map((u: { speaker?: string; text?: string; start_time?: number; end_time?: number }, i: number) => ({
          speaker: u.speaker || `Speaker ${(i % 2) + 1}`,
          text: u.text || fallbackTranscript[i]?.text || '',
          start_time: u.start_time ?? fallbackTranscript[i]?.start_time ?? 0,
          end_time: u.end_time ?? fallbackTranscript[i]?.end_time ?? 0,
        }));
        
        const speakers = [...new Set(mergedTranscript.map((u: { speaker: string }) => u.speaker))];
        
        const { error: updateError } = await client
          .from('meetings')
          .update({
            transcript: mergedTranscript,
            participants: speakers,
            updated_at: new Date().toISOString(),
          })
          .eq('id', id);

        if (updateError) {
          return NextResponse.json({ error: updateError.message }, { status: 500 });
        }

        return NextResponse.json({
          success: true,
          data: {
            transcript: mergedTranscript,
            speakers,
          },
        });
      }
    }
    
    return NextResponse.json({ 
      error: '暂无转写内容，请先上传音频并转写',
      error_code: 'NO_TRANSCRIPT' 
    }, { status: 400 });
  }

  try {
    // Format transcript for LLM analysis
    const transcriptText = transcript
      .map((u) => `[${formatTime(u.start_time)}] ${u.text}`)
      .join('\n');

    // Initialize LLM client
    const config = new Config();
    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const llmClient = new LLMClient(config, customHeaders);

    const prompt = `你是一个专业的会议记录分析助手。请分析以下会议转写内容，识别不同的说话者。

## 输入
转写内容（带时间戳）：
${transcriptText}

## 分析规则
1. 根据对话交互模式识别说话者：问答、接话、打断等
2. 根据称呼和语气识别说话者：如"你说得对"、"我同意你的观点"
3. 根据内容主题识别说话者：不同角色可能讨论不同话题
4. 自动识别说话者数量，可以是2个或更多人
5. 说话者命名为 "Speaker 1", "Speaker 2", "Speaker 3" 等

## 输出格式
返回 JSON 数组，每条记录包含：
- speaker: 说话者标识（如 "Speaker 1"）
- text: 说话内容
- start_time: 开始时间（毫秒）
- end_time: 结束时间（毫秒）

请只返回 JSON 数组，不要包含其他内容。确保 JSON 格式正确。`;

    const messages = [{ role: 'user' as const, content: prompt }];
    const response = await llmClient.invoke(messages, { temperature: 0.3 });

    // Parse LLM response
    let diarizedTranscript;
    try {
      // Extract JSON from response
      const jsonMatch = response.content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        diarizedTranscript = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No valid JSON array found in response');
      }
    } catch {
      // If parsing fails, keep original transcript with default speaker
      diarizedTranscript = transcript.map(u => ({
        ...u,
        speaker: 'Speaker 1',
      }));
    }

    // Validate and merge with original timestamps
    const mergedTranscript = diarizedTranscript.map((u: { speaker?: string; text?: string; start_time?: number; end_time?: number }, i: number) => ({
      speaker: u.speaker || `Speaker ${(i % 2) + 1}`,
      text: u.text || transcript[i]?.text || '',
      start_time: u.start_time ?? transcript[i]?.start_time ?? 0,
      end_time: u.end_time ?? transcript[i]?.end_time ?? 0,
    }));

    // Extract unique speakers
    const speakers = [...new Set(mergedTranscript.map((u: { speaker: string }) => u.speaker))];

    // Update meeting
    const { error: updateError } = await client
      .from('meetings')
      .update({
        transcript: mergedTranscript,
        participants: speakers,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      data: {
        transcript: mergedTranscript,
        speakers,
      },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Speaker diarization failed';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
}
