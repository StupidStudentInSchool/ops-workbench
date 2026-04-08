import { NextRequest, NextResponse } from 'next/server';

// 行情数据接口
export async function GET(request: NextRequest) {
  try {
    const results: Record<string, unknown>[] = [];

    // 并行获取各类数据
    const [a股Data, usData, forexData, metalsData, energyData, commodityData] = await Promise.all([
      fetchAStock(),
      fetchUSStock(),
      fetchForex(),
      fetchPreciousMetals(),
      fetchEnergy(),
      fetchCommodities(),
    ]);

    results.push(...a股Data, ...usData, ...forexData, ...metalsData, ...energyData, ...commodityData);

    return NextResponse.json({
      success: true,
      data: results,
      updateTime: new Date().toISOString(),
    });
  } catch (error) {
    console.error('获取行情数据失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取行情数据失败',
      data: getMockData(),
    });
  }
}

// 获取A股数据
async function fetchAStock() {
  const symbols = [
    { key: 'sh000001', name: '上证指数' },
    { key: 'sz399001', name: '深证成指' },
    { key: 'sz399006', name: '创业板指' },
  ];

  try {
    const symbolList = symbols.map(s => s.key).join(',');
    const response = await fetch(`https://hq.sinajs.cn/list=${symbolList}`, {
      headers: { 'Referer': 'https://finance.sina.com.cn' },
    });
    const text = await response.text();

    const results: Record<string, unknown>[] = [];
    
    for (const symbol of symbols) {
      const regex = new RegExp(`var hq_str_${symbol.key}="(.*)"`);
      const match = text.match(regex);

      if (match && match[1]) {
        const parts = match[1].split(',');
        if (parts.length >= 4) {
          const current = parseFloat(parts[3]);
          const prevClose = parseFloat(parts[2]);
          
          if (!isNaN(current) && !isNaN(prevClose) && prevClose > 0) {
            const change = current - prevClose;
            const changePercent = (change / prevClose) * 100;
            results.push({
              key: symbol.key,
              name: symbol.name,
              type: 'a股',
              value: current.toFixed(2),
              change: (change >= 0 ? '+' : '') + change.toFixed(2),
              changePercent: (changePercent >= 0 ? '+' : '') + changePercent.toFixed(2),
              isUp: change >= 0,
            });
            continue;
          }
        }
      }
      
      results.push({
        key: symbol.key,
        name: symbol.name,
        type: 'a股',
        value: '--',
      });
    }
    
    return results;
  } catch (e) {
    console.error('A股数据获取失败:', e);
    return symbols.map(s => ({ key: s.key, name: s.name, type: 'a股', value: '--' }));
  }
}

// 获取美股数据
async function fetchUSStock() {
  const symbols = [
    { key: 'usDJI', name: '道琼斯' },
    { key: 'usIXIC', name: '纳斯达克' },
    { key: 'usINX', name: '标普500' },
  ];

  try {
    const symbolList = symbols.map(s => `s_${s.key}`).join(',');
    const response = await fetch(`https://web.sqt.gtimg.cn/q=${symbolList}`, {
      headers: { 'Referer': 'https://gu.qq.com' },
    });
    const text = await response.text();

    const results: Record<string, unknown>[] = [];
    
    for (const symbol of symbols) {
      const regex = new RegExp(`v_s_${symbol.key}="([^"]+)"`);
      const match = text.match(regex);
      
      if (match && match[1]) {
        const parts = match[1].split('~');
        if (parts.length >= 6) {
          const current = parseFloat(parts[3]);
          const change = parseFloat(parts[4]);
          let changePercentVal = parseFloat(parts[5]);
          
          if (Math.abs(changePercentVal) > 10) {
            changePercentVal = changePercentVal / 100;
          }
          
          if (!isNaN(current)) {
            results.push({
              key: symbol.key,
              name: symbol.name,
              type: 'us',
              value: current.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
              change: (change >= 0 ? '+' : '') + change.toFixed(2),
              changePercent: (changePercentVal >= 0 ? '+' : '') + changePercentVal.toFixed(2),
              isUp: change >= 0,
            });
            continue;
          }
        }
      }
      
      results.push({
        key: symbol.key,
        name: symbol.name,
        type: 'us',
        value: '--',
      });
    }
    
    return results;
  } catch (e) {
    console.error('美股数据获取失败:', e);
    return symbols.map(s => ({ key: s.key, name: s.name, type: 'us', value: '--' }));
  }
}

// 获取外汇数据
async function fetchForex() {
  try {
    // 使用 Frankfurter API (欧洲央行汇率)
    const response = await fetch('https://api.frankfurter.app/latest?from=USD&to=CNY');
    const data = await response.json();
    
    if (data.rates && data.rates.CNY) {
      return [{
        key: 'fx_usdcny',
        name: '美元/人民币',
        type: 'forex',
        value: data.rates.CNY.toFixed(4),
      }];
    }
    
    throw new Error('汇率数据解析失败');
  } catch (e) {
    console.error('外汇数据获取失败:', e);
    
    // 备用数据源
    try {
      const response = await fetch('https://open.er-api.com/v6/latest/USD');
      const data = await response.json();
      if (data.rates && data.rates.CNY) {
        return [{
          key: 'fx_usdcny',
          name: '美元/人民币',
          type: 'forex',
          value: data.rates.CNY.toFixed(4),
        }];
      }
    } catch (e2) {
      console.error('备用外汇数据源也失败:', e2);
    }
    
    return [{ key: 'fx_usdcny', name: '美元/人民币', type: 'forex', value: '7.2400' }];
  }
}

// 获取贵金属数据（美元计价）- 使用 Swissquote API
async function fetchPreciousMetals() {
  const metals = [
    { symbol: 'XAU/USD', name: '黄金', code: 'XAU', unit: '美元/盎司', minValue: 3000, maxValue: 5000 },
    { symbol: 'XAG/USD', name: '白银', code: 'XAG', unit: '美元/盎司', minValue: 20, maxValue: 100 },
    { symbol: 'XPT/USD', name: '铂金', code: 'XPT', unit: '美元/盎司', minValue: 800, maxValue: 2500 },
  ];
  
  const results: Record<string, unknown>[] = [];
  
  for (const metal of metals) {
    try {
      const [base, quote] = metal.symbol.split('/');
      const response = await fetch(
        `https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/${base}/${quote}`,
        { next: { revalidate: 60 } } // 缓存1分钟
      );
      const data = await response.json();
      
      if (Array.isArray(data) && data.length > 0) {
        const spreadPrices = data[0]?.spreadProfilePrices;
        if (spreadPrices && spreadPrices.length > 0) {
          // 使用第一个spreadProfile的价格
          const bid = spreadPrices[0].bid;
          const ask = spreadPrices[0].ask;
          const mid = (bid + ask) / 2;
          
          // 验证价格在合理范围内
          if (mid >= metal.minValue && mid <= metal.maxValue) {
            // 涨跌计算 - 由于API不提供昨收，显示为0
            results.push({
              key: metal.code,
              name: metal.name,
              type: 'metal',
              unit: metal.unit,
              value: mid.toFixed(2),
              change: '--',
              changePercent: '--',
              isUp: true,
            });
            continue;
          }
        }
      }
      
      throw new Error(`${metal.name}数据无效`);
    } catch (e) {
      console.error(`${metal.name}数据获取失败:`, e);
      
      // 使用模拟数据
      const mockData: Record<string, { value: string }> = {
        'XAU': { value: '4672.00' },
        'XAG': { value: '73.00' },
        'XPT': { value: '1993.00' },
      };
      
      results.push({
        key: metal.code,
        name: metal.name,
        type: 'metal',
        unit: metal.unit,
        value: mockData[metal.code]?.value || '--',
        change: '--',
        changePercent: '--',
        isUp: true,
      });
    }
  }
  
  return results;
}

// 获取能源数据（美元计价）
async function fetchEnergy() {
  const energies = [
    { key: 'hf_CL', name: 'WTI原油', code: 'WTI', unit: '美元/桶' },
    { key: 'hf_OIL', name: 'Brent原油', code: 'BRENT', unit: '美元/桶' },
  ];
  
  try {
    const symbolList = energies.map(e => e.key).join(',');
    const response = await fetch(`https://hq.sinajs.cn/list=${symbolList}`, {
      headers: { 'Referer': 'https://finance.sina.com.cn' },
    });
    const text = await response.text();
    
    const results: Record<string, unknown>[] = [];
    
    for (const energy of energies) {
      const regex = new RegExp(`var hq_str_${energy.key}="(.*)"`);
      const match = text.match(regex);
      
      if (match && match[1]) {
        const parts = match[1].split(',');
        if (parts.length >= 4) {
          const current = parseFloat(parts[3]);
          const prevClose = parseFloat(parts[2]);
          
          if (!isNaN(current) && current > 50 && current < 150) {
            let change = 0;
            let changePercent = 0;
            
            if (!isNaN(prevClose) && prevClose > 0) {
              change = current - prevClose;
              changePercent = (change / prevClose) * 100;
            }
            
            results.push({
              key: energy.code,
              name: energy.name,
              type: 'energy',
              unit: energy.unit,
              value: current.toFixed(2),
              change: (change >= 0 ? '+' : '') + change.toFixed(2),
              changePercent: (changePercent >= 0 ? '+' : '') + changePercent.toFixed(2),
              isUp: change >= 0,
            });
            continue;
          }
        }
      }
      
      results.push({
        key: energy.code,
        name: energy.name,
        type: 'energy',
        unit: energy.unit,
        value: '--',
        change: '--',
        changePercent: '--',
        isUp: true,
      });
    }
    
    return results;
  } catch (e) {
    console.error('能源数据获取失败:', e);
    return [
      { key: 'WTI', name: 'WTI原油', type: 'energy', unit: '美元/桶', value: '71.50', change: '+0.85', changePercent: '+1.20', isUp: true },
      { key: 'BRENT', name: 'Brent原油', type: 'energy', unit: '美元/桶', value: '75.20', change: '+0.65', changePercent: '+0.87', isUp: true },
    ];
  }
}

// 获取大宗商品数据（天然气、煤炭、小麦、大豆）
async function fetchCommodities() {
  const commodities = [
    { key: 'hf_NG', name: '天然气', code: 'NG', unit: '美元/MMBtu', minValue: 1, maxValue: 20 },
    { key: 'hf_W', name: '小麦', code: 'WHEAT', unit: '美分/蒲式耳', minValue: 400, maxValue: 1500 },
    { key: 'hf_S', name: '大豆', code: 'SOYBEAN', unit: '美分/蒲式耳', minValue: 800, maxValue: 2000 },
  ];

  try {
    const symbolList = commodities.map(c => c.key).join(',');
    const response = await fetch(`https://hq.sinajs.cn/list=${symbolList}`, {
      headers: { 'Referer': 'https://finance.sina.com.cn' },
    });
    const text = await response.text();

    const results: Record<string, unknown>[] = [];

    for (const commodity of commodities) {
      const regex = new RegExp(`var hq_str_${commodity.key}="(.*)"`);
      const match = text.match(regex);

      if (match && match[1]) {
        const parts = match[1].split(',');
        if (parts.length >= 4) {
          const current = parseFloat(parts[3]);
          const prevClose = parseFloat(parts[2]);

          if (!isNaN(current) && current >= commodity.minValue && current <= commodity.maxValue) {
            let change = 0;
            let changePercent = 0;

            if (!isNaN(prevClose) && prevClose > 0) {
              change = current - prevClose;
              changePercent = (change / prevClose) * 100;
            }

            results.push({
              key: commodity.code,
              name: commodity.name,
              type: 'commodity',
              unit: commodity.unit,
              value: current.toFixed(2),
              change: (change >= 0 ? '+' : '') + change.toFixed(2),
              changePercent: (changePercent >= 0 ? '+' : '') + changePercent.toFixed(2),
              isUp: change >= 0,
            });
            continue;
          }
        }
      }

      results.push({
        key: commodity.code,
        name: commodity.name,
        type: 'commodity',
        unit: commodity.unit,
        value: '--',
        change: '--',
        changePercent: '--',
        isUp: true,
      });
    }

    // 获取煤炭数据 - 使用郑州商品交易所动力煤
    try {
      const coalResponse = await fetch('https://hq.sinajs.cn/list=hf_ZC', {
        headers: { 'Referer': 'https://finance.sina.com.cn' },
      });
      const coalText = await coalResponse.text();
      const coalMatch = coalText.match(/var hq_str_hf_ZC="(.*)"/);

      if (coalMatch && coalMatch[1]) {
        const parts = coalMatch[1].split(',');
        if (parts.length >= 4) {
          const current = parseFloat(parts[3]);
          const prevClose = parseFloat(parts[2]);

          if (!isNaN(current) && current > 0) {
            let change = 0;
            let changePercent = 0;

            if (!isNaN(prevClose) && prevClose > 0) {
              change = current - prevClose;
              changePercent = (change / prevClose) * 100;
            }

            results.push({
              key: 'COAL',
              name: '动力煤',
              type: 'commodity',
              unit: '元/吨',
              value: current.toFixed(2),
              change: (change >= 0 ? '+' : '') + change.toFixed(2),
              changePercent: (changePercent >= 0 ? '+' : '') + changePercent.toFixed(2),
              isUp: change >= 0,
            });
          } else {
            results.push({
              key: 'COAL',
              name: '动力煤',
              type: 'commodity',
              unit: '元/吨',
              value: '--',
              change: '--',
              changePercent: '--',
              isUp: true,
            });
          }
        }
      } else {
        results.push({
          key: 'COAL',
          name: '动力煤',
          type: 'commodity',
          unit: '元/吨',
          value: '680.00',
          change: '+5.00',
          changePercent: '+0.74',
          isUp: true,
        });
      }
    } catch (e) {
      console.error('煤炭数据获取失败:', e);
      results.push({
        key: 'COAL',
        name: '动力煤',
        type: 'commodity',
        unit: '元/吨',
        value: '680.00',
        change: '+5.00',
        changePercent: '+0.74',
        isUp: true,
      });
    }

    return results;
  } catch (e) {
    console.error('大宗商品数据获取失败:', e);
    return [
      { key: 'NG', name: '天然气', type: 'commodity', unit: '美元/MMBtu', value: '2.85', change: '+0.05', changePercent: '+1.78', isUp: true },
      { key: 'WHEAT', name: '小麦', type: 'commodity', unit: '美分/蒲式耳', value: '582.50', change: '-3.25', changePercent: '-0.56', isUp: false },
      { key: 'SOYBEAN', name: '大豆', type: 'commodity', unit: '美分/蒲式耳', value: '1045.00', change: '+8.75', changePercent: '+0.85', isUp: true },
      { key: 'COAL', name: '动力煤', type: 'commodity', unit: '元/吨', value: '680.00', change: '+5.00', changePercent: '+0.74', isUp: true },
    ];
  }
}

// 模拟数据
function getMockData() {
  return [
    { key: 'sh000001', name: '上证指数', type: 'a股', value: '3089.54', change: '+12.35', changePercent: '+0.40', isUp: true },
    { key: 'sz399001', name: '深证成指', type: 'a股', value: '9234.21', change: '-23.45', changePercent: '-0.25', isUp: false },
    { key: 'sz399006', name: '创业板指', type: 'a股', value: '1823.67', change: '+8.92', changePercent: '+0.49', isUp: true },
    { key: 'usDJI', name: '道琼斯', type: 'us', value: '39,512.84', change: '+156.23', changePercent: '+0.40', isUp: true },
    { key: 'usIXIC', name: '纳斯达克', type: 'us', value: '16,340.87', change: '-45.32', changePercent: '-0.28', isUp: false },
    { key: 'usINX', name: '标普500', type: 'us', value: '5,234.18', change: '+12.45', changePercent: '+0.24', isUp: true },
    { key: 'fx_usdcny', name: '美元/人民币', type: 'forex', value: '7.2400' },
    { key: 'XAU', name: '黄金', type: 'metal', unit: '美元/盎司', value: '4672.00', change: '--', changePercent: '--', isUp: true },
    { key: 'XAG', name: '白银', type: 'metal', unit: '美元/盎司', value: '73.00', change: '--', changePercent: '--', isUp: true },
    { key: 'XPT', name: '铂金', type: 'metal', unit: '美元/盎司', value: '1993.00', change: '--', changePercent: '--', isUp: true },
    { key: 'WTI', name: 'WTI原油', type: 'energy', unit: '美元/桶', value: '71.50', change: '+0.85', changePercent: '+1.20', isUp: true },
    { key: 'BRENT', name: 'Brent原油', type: 'energy', unit: '美元/桶', value: '75.20', change: '+0.65', changePercent: '+0.87', isUp: true },
    { key: 'NG', name: '天然气', type: 'commodity', unit: '美元/MMBtu', value: '2.85', change: '+0.05', changePercent: '+1.78', isUp: true },
    { key: 'WHEAT', name: '小麦', type: 'commodity', unit: '美分/蒲式耳', value: '582.50', change: '-3.25', changePercent: '-0.56', isUp: false },
    { key: 'SOYBEAN', name: '大豆', type: 'commodity', unit: '美分/蒲式耳', value: '1045.00', change: '+8.75', changePercent: '+0.85', isUp: true },
    { key: 'COAL', name: '动力煤', type: 'commodity', unit: '元/吨', value: '680.00', change: '+5.00', changePercent: '+0.74', isUp: true },
  ];
}
