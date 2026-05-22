import { NextRequest } from 'next/server';
import { LLMClient, Config, HeaderUtils } from 'coze-coding-dev-sdk';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const { keyword, count = 6, existingKeywords = [] } = await request.json();

    if (!keyword || typeof keyword !== 'string') {
      return new Response(JSON.stringify({ error: '关键词不能为空' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new LLMClient(config, customHeaders);

    // 构建已有词汇提示
    const existingHint = existingKeywords.length > 0 
      ? `\n\n已有的关键词（请勿生成相同或语义相近的词）：\n${existingKeywords.join('、')}` 
      : '';

    const systemPrompt = `你是一个创意思维发散助手。你的任务是根据用户给定的关键词，发散出 ${count} 个相关的关键词。
${existingHint}

规则：
1. 关键词要多样化，涵盖不同维度（相关概念、应用场景、技术领域、延伸思考等）
2. 每个关键词用换行分隔
3. 只输出关键词，不要编号、不要解释、不要其他内容
4. 关键词要简洁有力，一般是 2-8 个字
5. **重要**：确保每个关键词有明显的语义差异，不要输出意思相近或同义的词
   - 错误示例：兼职创收、兼职增收、兼职赚钱（意思太相似）
   - 正确示例：兼职创收、技能变现、副业规划、自由职业（各有不同侧重点）
6. 如果某个词与已生成的词或已有词汇含义相近，请替换成不同维度的词
7. 确保新生成的词与已有词汇在语义上有明显区分`;

    const messages = [
      { role: 'system' as const, content: systemPrompt },
      { role: 'user' as const, content: `请根据「${keyword}」发散出 ${count} 个语义有明显差异的关键词` },
    ];

    const stream = client.stream(messages, {
      model: 'doubao-seed-2-0-mini-260215', // 使用快速模型
      temperature: 0.9, // 高温度增加创意
    });

    // 创建 SSE 流
    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        let fullText = '';
        const sentKeywords = new Set<string>();

        try {
          // 先收集完整响应
          for await (const chunk of stream) {
            if (chunk.content) {
              fullText += chunk.content.toString();
            }
          }

          // 解析关键词
          const lines = fullText.split('\n').filter((line) => line.trim());
          for (const line of lines) {
            const keyword = line
              .trim()
              .replace(/^\d+[.、\s]*/, '') // 移除编号
              .replace(/[【】《》「」『』【】\-\*]/g, '') // 移除标点
              .trim();

            // 避免重复和过短/过长的关键词
            if (
              keyword &&
              keyword.length >= 2 &&
              keyword.length <= 20 &&
              !sentKeywords.has(keyword) &&
              !keyword.includes('关键词') &&
              !keyword.includes('相关')
            ) {
              sentKeywords.add(keyword);
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ keyword })}\n\n`)
              );
            }
          }

          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        } catch (error) {
          console.error('Stream error:', error);
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ error: '生成失败' })}\n\n`)
          );
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (error) {
    console.error('API error:', error);
    return new Response(JSON.stringify({ error: '服务器错误' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
