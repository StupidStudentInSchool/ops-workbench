import { NextRequest, NextResponse } from 'next/server';

interface RSSItem {
  title: string;
  link: string;
  description: string;
  pubDate: string;
  category: string;
  source: string;
  content: string; // 完整HTML内容
}

export async function GET(request: NextRequest) {
  try {
    // 直接使用 fetch 获取 RSS feed（不通过 SDK）
    const response = await fetch('https://duanyytop.github.io/agents-radar/feed.xml', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; OPC-Dashboard/1.0)',
        'Accept': 'application/xml, text/xml, */*',
      },
    });

    if (!response.ok) {
      return NextResponse.json({ error: 'Failed to fetch RSS feed' }, { status: 500 });
    }

    const xml = await response.text();

    console.log('=== RSS Debug ===');
    console.log('Content length:', xml.length);
    console.log('Has </item>:', xml.includes('</item>'));

    // 解析 XML
    const items = parseRSS(xml);
    console.log('Parsed items:', items.length);

    // 按分类整理
    const categorized = categorizeItems(items);

    return NextResponse.json({
      success: true,
      data: categorized,
      updateTime: new Date().toISOString(),
      totalCount: items.length,
    });
  } catch (error) {
    console.error('RSS fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch RSS feed', details: String(error) },
      { status: 500 }
    );
  }
}

function parseRSS(xml: string): RSSItem[] {
  const items: RSSItem[] = [];
  
  // 使用正则表达式匹配 item 标签
  const itemRegex = /<item[^>]*>([\s\S]*?)<\/item>/gi;
  let match;

  while ((match = itemRegex.exec(xml)) !== null) {
    const itemContent = match[1];
    
    const title = extractTag(itemContent, 'title');
    const link = extractTag(itemContent, 'link');
    const description = extractCDATA(extractTag(itemContent, 'description'));
    const pubDate = extractTag(itemContent, 'pubDate');
    const category = extractTag(itemContent, 'category');
    const source = 'Agents Radar';
    
    // 提取完整内容 (content:encoded)
    let fullContent = extractCDATA(extractTag(itemContent, 'content:encoded'));
    
    // 如果没有content:encoded，尝试带命名空间的版本
    if (!fullContent) {
      const encodedRegex = /<content:encoded[^>]*><!\[CDATA\[([\s\S]*?)\]\]><\/content:encoded>/i;
      const encodedMatch = itemContent.match(encodedRegex);
      if (encodedMatch) {
        fullContent = encodedMatch[1];
      }
    }
    
    // 如果还是没有，使用description
    if (!fullContent && description) {
      fullContent = `<p>${description}</p>`;
    }

    // 过滤掉英文版本（链接包含 -en 后缀的）
    if (link && link.includes('-en#') || link && link.endsWith('-en')) {
      continue;
    }

    if (title && link) {
      items.push({
        title: decodeHTMLEntities(title),
        link,
        description: stripHTML(description).substring(0, 200),
        pubDate,
        category: category || '未分类',
        source,
        content: fullContent || '',
      });
    }
  }

  return items;
}

function extractTag(xml: string, tag: string): string {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\/${tag}>`, 'i');
  const match = xml.match(regex);
  return match ? match[1].trim() : '';
}

function extractCDATA(content: string): string {
  const cdataRegex = /<!\[CDATA\[([\s\S]*?)\]\]>/;
  const match = content.match(cdataRegex);
  return match ? match[1] : content;
}

function stripHTML(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeHTMLEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function categorizeItems(items: RSSItem[]) {
  // 定义分类映射（基于图片中的分类方式）
  const categoryMapping: Record<string, string[]> = {
    'AI CLI工具': ['cli', 'claude code', 'codex', 'gemini cli', 'copilot', 'terminal', '命令行'],
    'AI Agents生态': ['agent', 'agents', '智能体', 'autonomous', 'langchain', 'langgraph'],
    'OpenAI & Anthropic': ['openai', 'gpt', 'anthropic', 'claude', 'chatgpt'],
    'GitHub AI趋势': ['github', '开源', 'open source', 'repository', '项目', 'release'],
    'HN社区动态': ['hacker news', 'hn', '讨论', '热议', 'reddit'],
    'Product Hunt AI': ['product hunt', '产品', 'launch', '发布'],
    'ArXiv AI研究': ['arxiv', 'paper', '论文', '研究', 'research'],
    'HF热门模型': ['huggingface', 'hf', 'model', '模型', 'transformers'],
    '技术社区AI': ['技术', '社区', 'tutorial', '教程', 'best practice'],
  };

  // 定义分类排序顺序
  const categoryOrder = [
    'AI CLI工具',
    'AI Agents生态',
    'OpenAI & Anthropic',
    'GitHub AI趋势',
    'HN社区动态',
    'Product Hunt AI',
    'ArXiv AI研究',
    'HF热门模型',
    '技术社区AI',
  ];

  // 1. 先按日期排序（最新的在前面）
  const sortedByDate = [...items].sort((a, b) => {
    const dateA = new Date(a.pubDate).getTime();
    const dateB = new Date(b.pubDate).getTime();
    return dateB - dateA; // 最新的在前面
  });

  const categorized: Record<string, RSSItem[]> = {
    'AI CLI工具': [],
    'AI Agents生态': [],
    'OpenAI & Anthropic': [],
    'GitHub AI趋势': [],
    'HN社区动态': [],
    'Product Hunt AI': [],
    'ArXiv AI研究': [],
    'HF热门模型': [],
    '技术社区AI': [],
  };

  // 根据标题和描述分类（已按日期排序的数据）
  sortedByDate.forEach(item => {
    const text = `${item.title} ${item.description} ${item.category}`.toLowerCase();
    let assigned = false;

    for (const category of categoryOrder) {
      const keywords = categoryMapping[category] || [];
      if (keywords.some(keyword => text.includes(keyword.toLowerCase()))) {
        if (categorized[category]) {
          categorized[category].push(item);
          assigned = true;
          break;
        }
      }
    }

    // 未分类的放入技术社区AI
    if (!assigned) {
      categorized['技术社区AI'].push(item);
    }
  });

  // 每个分类只保留最新的5条（已经按日期排序，所以直接取前5条）
  for (const category of Object.keys(categorized)) {
    categorized[category] = categorized[category].slice(0, 5);
  }

  // 按照分类顺序重新组织结果
  const orderedCategorized: Record<string, RSSItem[]> = {};
  for (const category of categoryOrder) {
    if (categorized[category] && categorized[category].length > 0) {
      orderedCategorized[category] = categorized[category];
    }
  }

  return orderedCategorized;
}
