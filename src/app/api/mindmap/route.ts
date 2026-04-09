import { NextRequest, NextResponse } from 'next/server';
import { LLMClient, Config, HeaderUtils } from 'coze-coding-dev-sdk';

interface Task {
  id: string;
  content: string;
  priority?: number;
}

interface MindMapNode {
  id: string;
  content: string;
  priority?: number;
  children?: MindMapNode[];
}

export async function POST(request: NextRequest) {
  try {
    const { tasks } = await request.json();
    
    if (!tasks || !Array.isArray(tasks) || tasks.length < 2) {
      return NextResponse.json({ 
        error: '请提供至少2个任务进行分析' 
      }, { status: 400 });
    }

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new LLMClient(config, customHeaders);

    // 构建提示词
    const tasksList = tasks.map((t: Task, i: number) => 
      `${i + 1}. ${t.content}${t.priority !== undefined ? ` (优先级: ${t.priority === 2 ? '紧急' : t.priority === 1 ? '重要' : '普通'})` : ''}`
    ).join('\n');

    const systemPrompt = `你是一个任务管理专家，擅长分析任务之间的关联性。请分析用户提供的任务列表，找出它们之间的关系，并生成一个思维导图结构。

要求：
1. 将任务分组，找出相似或相关的任务
2. 确定任务的依赖关系（前置任务、后置任务）
3. 识别可以并行执行的任务
4. 给出一个总的主题或目标

请以JSON格式返回分析结果：
{
  "root": {
    "id": "root",
    "content": "今日核心目标/主题（用一句话概括今天的主要工作）",
    "children": [
      {
        "id": "group-1",
        "content": "任务组名称（如：准备工作、核心任务、收尾工作等）",
        "children": [
          {
            "id": "task-1",
            "content": "具体任务内容"
          }
        ]
      }
    ]
  },
  "insights": [
    "建议1：描述任务之间的重要关联或执行顺序建议",
    "建议2：其他有价值的分析"
  ]
}

注意：
- 只分析给定的任务，不要编造额外的任务
- insights 最多3条建议
- 返回纯JSON，不要包含其他文字`;    const userPrompt = `请分析以下今日任务：

${tasksList}

根据任务内容，分析它们的关联性并生成思维导图。`;

    const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ];

    let responseContent = '';
    
    try {
      const response = await client.invoke(messages, {
        model: 'doubao-seed-2-0-pro-260215',
        temperature: 0.7,
      });
      responseContent = response.content;
    } catch (llmError) {
      console.error('LLM调用失败:', llmError);
      // 如果LLM调用失败，使用简单的分组逻辑
      return NextResponse.json({
        data: generateSimpleMindMap(tasks)
      });
    }

    // 解析JSON响应
    try {
      // 尝试提取JSON（可能有markdown代码块）
      let jsonStr = responseContent;
      
      // 移除 markdown 代码块标记
      const jsonMatch = responseContent.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        jsonStr = jsonMatch[1];
      }
      
      // 尝试直接解析
      let result;
      try {
        result = JSON.parse(jsonStr);
      } catch {
        // 如果直接解析失败，尝试清理
        const cleaned = jsonStr
          .replace(/[\u0000-\u001F]+/g, '')
          .replace(/,\s*([\]}])/g, '$1');
        result = JSON.parse(cleaned);
      }

      // 验证结构
      if (!result.root) {
        throw new Error('Invalid response structure');
      }

      // 将原始任务的 priority 添加回去
      const taskPriorityMap = new Map(tasks.map(t => [t.content, t.priority]));
      
      function addPriority(node: MindMapNode): MindMapNode {
        return {
          ...node,
          priority: taskPriorityMap.get(node.content) ?? node.priority,
          children: node.children?.map(addPriority),
        };
      }

      return NextResponse.json({
        data: {
          root: addPriority(result.root),
          insights: result.insights || [],
        }
      });
    } catch (parseError) {
      console.error('解析LLM响应失败:', parseError, responseContent);
      // 返回简单的分组
      return NextResponse.json({
        data: generateSimpleMindMap(tasks)
      });
    }

  } catch (error) {
    console.error('Mind map API error:', error);
    return NextResponse.json({ 
      error: '生成思维导图失败，请重试' 
    }, { status: 500 });
  }
}

// 简单的分组逻辑（当LLM调用失败时使用）
function generateSimpleMindMap(tasks: Task[]): { root: MindMapNode; insights: string[] } {
  const priorityGroups: Record<number, Task[]> = {
    2: [],
    1: [],
    0: [],
  };

  tasks.forEach(task => {
    const priority = task.priority ?? 0;
    priorityGroups[priority].push(task);
  });

  const children: MindMapNode[] = [];

  if (priorityGroups[2].length > 0) {
    children.push({
      id: 'urgent',
      content: '紧急任务',
      priority: 2,
      children: priorityGroups[2].map(t => ({
        id: t.id,
        content: t.content,
        priority: 2,
      })),
    });
  }

  if (priorityGroups[1].length > 0) {
    children.push({
      id: 'important',
      content: '重要任务',
      priority: 1,
      children: priorityGroups[1].map(t => ({
        id: t.id,
        content: t.content,
        priority: 1,
      })),
    });
  }

  if (priorityGroups[0].length > 0) {
    children.push({
      id: 'normal',
      content: '普通任务',
      priority: 0,
      children: priorityGroups[0].map(t => ({
        id: t.id,
        content: t.content,
        priority: 0,
      })),
    });
  }

  return {
    root: {
      id: 'root',
      content: '今日任务概览',
      children,
    },
    insights: [
      '建议按紧急程度优先处理紧急任务',
      '注意合理安排时间，避免任务堆积',
    ],
  };
}
