import { NextRequest, NextResponse } from 'next/server';
import { LLMClient, Config, HeaderUtils } from 'coze-coding-dev-sdk';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { extractAuth } from '@/lib/auth-helper';

// POST - Generate meeting summary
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
    .select('id, user_id, transcript, title')
    .eq('id', id)
    .single();

  if (fetchError || !meeting) {
    return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
  }

  // Verify meeting belongs to current user
  if (meeting.user_id !== auth.userId) {
    return NextResponse.json({ error: 'Unauthorized access to this meeting' }, { status: 403 });
  }

  const transcript = meeting.transcript as Array<{ speaker: string; text: string; start_time: number }>;
  
  if (!transcript || transcript.length === 0) {
    return NextResponse.json({ 
      error: '暂无转写内容，请先上传音频并转写',
      error_code: 'NO_TRANSCRIPT' 
    }, { status: 400 });
  }

  try {
    // Format transcript for LLM
    const transcriptText = transcript
      .map(u => `[${u.speaker}] ${u.text}`)
      .join('\n');

    // Initialize LLM client
    const config = new Config();
    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const llmClient = new LLMClient(config, customHeaders);

    const prompt = `你是一个专业的会议纪要助手。请根据以下会议转写内容，生成结构化的会议纪要。

## 会议标题
${meeting.title}

## 会议转写内容
${transcriptText}

## 输出要求
请生成以下内容，使用 JSON 格式返回：

1. **summary**: 会议纪要全文（Markdown 格式），包含：
   - 会议主题（一句话概括）
   - 主要议题（列表形式）
   - 讨论要点（按议题分类，注明说话者）
   - 结论与决议

2. **topics**: 主要议题数组，格式：[{ "topic": "议题名称", "points": ["要点1", "要点2"] }]

3. **action_items**: 待办事项数组，格式：[{ "task": "任务描述", "assignee": "负责人", "due_date": "截止日期（如有）", "status": "pending" }]

请只返回 JSON 对象，格式如下：
{
  "summary": "会议纪要全文...",
  "topics": [...],
  "action_items": [...]
}`;

    const messages = [{ role: 'user' as const, content: prompt }];
    const response = await llmClient.invoke(messages, { temperature: 0.5 });

    // Parse LLM response
    let summaryData;
    try {
      // Extract JSON from response
      const jsonMatch = response.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        summaryData = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No valid JSON found in response');
      }
    } catch {
      // If parsing fails, use raw response as summary
      summaryData = {
        summary: response.content,
        topics: [],
        action_items: [],
      };
    }

    // Update meeting
    const { error: updateError } = await client
      .from('meetings')
      .update({
        summary: summaryData.summary,
        topics: summaryData.topics || [],
        action_items: summaryData.action_items || [],
        status: 'completed',
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      data: summaryData,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Summary generation failed';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
