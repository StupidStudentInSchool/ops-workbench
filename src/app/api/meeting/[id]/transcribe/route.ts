import { NextRequest, NextResponse } from 'next/server';
import { ASRClient, Config, HeaderUtils } from 'coze-coding-dev-sdk';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { extractAuth } from '@/lib/auth-helper';

// POST - Transcribe audio for a meeting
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
  const body = await request.json();
  const { audio_url } = body;

  if (!audio_url) {
    return NextResponse.json({ error: 'Audio URL is required' }, { status: 400 });
  }

  // Get meeting to verify it exists and belongs to current user
  const client = getSupabaseClient();
  const { data: meeting, error: fetchError } = await client
    .from('meetings')
    .select('id, user_id')
    .eq('id', id)
    .single();

  if (fetchError || !meeting) {
    return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
  }

  // Verify meeting belongs to current user
  if (meeting.user_id !== auth.userId) {
    return NextResponse.json({ error: 'Unauthorized access to this meeting' }, { status: 403 });
  }

  // Update status to transcribing
  await client
    .from('meetings')
    .update({ status: 'transcribing', updated_at: new Date().toISOString() })
    .eq('id', id);

  try {
    // Initialize ASR client
    const config = new Config();
    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const asrClient = new ASRClient(config, customHeaders);

    // Transcribe audio
    const result = await asrClient.recognize({
      uid: id,
      url: audio_url,
    });

    // Extract utterances with timestamps
    const utterances = result.utterances || [];
    const rawTranscript = result.text || '';

    // Check if we got any transcript
    if (utterances.length === 0 && !rawTranscript) {
      // Update status to error
      await client
        .from('meetings')
        .update({ 
          status: 'error', 
          updated_at: new Date().toISOString() 
        })
        .eq('id', id);
      
      return NextResponse.json({ 
        success: false, 
        error: '音频转写结果为空，可能原因：\n1. 音频中没有检测到语音\n2. 音频格式不支持\n3. 音频文件损坏\n\n请检查音频文件后重试' 
      }, { status: 400 });
    }

    // Format transcript with timestamps
    const transcript = utterances.map((u: { text?: string; start_time?: number; end_time?: number }) => ({
      text: u.text || '',
      start_time: u.start_time || 0,
      end_time: u.end_time || 0,
      speaker: 'Speaker 1', // Default, will be updated by diarization
    }));

    // If no utterances but we have raw text, create a simple transcript
    if (transcript.length === 0 && rawTranscript) {
      // Split by sentences for basic segmentation
      const sentences = rawTranscript.split(/[。！？.!?]/).filter((s: string) => s.trim());
      sentences.forEach((text: string, index: number) => {
        transcript.push({
          text: text.trim(),
          start_time: index * 5000, // Estimate 5 seconds per sentence
          end_time: (index + 1) * 5000,
          speaker: 'Speaker 1',
        });
      });
    }

    // Update meeting with transcript
    const duration = utterances.length > 0 
      ? Math.max(...utterances.map((u: { end_time?: number }) => u.end_time || 0)) / 1000 
      : 0;

    const { error: updateError } = await client
      .from('meetings')
      .update({
        audio_url,
        transcript,
        raw_transcript: rawTranscript,
        duration: Math.round(duration),
        status: 'transcribed',
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      data: {
        transcript,
        raw_transcript: rawTranscript,
        duration: Math.round(duration),
      },
    });
  } catch (error) {
    // Update status to error
    await client
      .from('meetings')
      .update({ status: 'error', updated_at: new Date().toISOString() })
      .eq('id', id);

    const errorMessage = error instanceof Error ? error.message : 'Transcription failed';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
