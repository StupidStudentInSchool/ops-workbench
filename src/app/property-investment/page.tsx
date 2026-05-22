"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Calculator,
  Info,
  TrendingUp,
  DollarSign,
  Percent,
  Home,
  Copy,
  RotateCcw,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";

interface InvestmentParams {
  monthlyRent: number;
  fundCostRate: number;
  auctionFeeRate: number;
  taxRate: number;
  vacancyRate: number;
  includeAuction: boolean;
}

interface ROIRow {
  roi: number;
  buyPrice: number;
  auctionPrice: number | null;
  suggestion: string;
  level: "neutral" | "good" | "excellent" | "warning";
}

export default function PropertyInvestmentPage() {
  const [params, setParams] = useState<InvestmentParams>({
    monthlyRent: 450,
    fundCostRate: 3,
    auctionFeeRate: 6,
    taxRate: 0,
    vacancyRate: 5,
    includeAuction: false,
  });

  const [results, setResults] = useState<{
    annualRent: number;
    netAnnualIncome: number;
    fundCostLine: number;
    roiTable: ROIRow[];
    recommendedRange: { min: number; max: number };
  } | null>(null);

  // 计算逻辑
  const calculateInvestment = () => {
    const annualRent = params.monthlyRent * 12;
    
    // 净年收益 = 年租金 × (1 - 税费率 - 空置率)
    const netAnnualIncome = annualRent * (1 - params.taxRate / 100 - params.vacancyRate / 100);
    
    // 资金成本线（3% ROI对应的买入价）
    const fundCostLine = netAnnualIncome / (params.fundCostRate / 100);
    
    // ROI表格
    const roiLevels = [3, 4, 5, 6, 8, 10];
    const roiTable: ROIRow[] = roiLevels.map((roi) => {
      const buyPrice = netAnnualIncome / (roi / 100);
      const auctionPrice = params.includeAuction
        ? buyPrice / (1 + params.auctionFeeRate / 100)
        : null;
      
      let suggestion = "";
      let level: "neutral" | "good" | "excellent" | "warning" = "neutral";
      
      if (roi <= params.fundCostRate) {
        suggestion = "勉强跑平资金成本，无超额回报";
        level = "neutral";
      } else if (roi <= 4) {
        suggestion = "开始有投资吸引力";
        level = "good";
      } else if (roi <= 6) {
        suggestion = "比较理想的租金回报";
        level = "good";
      } else if (roi <= 8) {
        suggestion = "性价比较高，值得入手";
        level = "excellent";
      } else {
        suggestion = "极佳机会，需警惕风险";
        level = "warning";
      }
      
      return { roi, buyPrice, auctionPrice, suggestion, level };
    });
    
    // 推荐买入区间（5%-8% ROI）
    const recommendedRange = {
      min: Math.round(netAnnualIncome / 0.08),
      max: Math.round(netAnnualIncome / 0.05),
    };
    
    setResults({
      annualRent,
      netAnnualIncome,
      fundCostLine,
      roiTable,
      recommendedRange,
    });
  };

  // 参数变化时自动计算
  useEffect(() => {
    calculateInvestment();
  }, [params]);

  // 复制结果
  const copyResults = () => {
    if (!results) return;
    
    let text = `🏠 房产投资评估报告\n\n`;
    text += `📊 基础收益\n`;
    text += `• 月租金: ${params.monthlyRent} 元\n`;
    text += `• 年租金: ${results.annualRent.toLocaleString()} 元\n`;
    text += `• 净年收益: ${results.netAnnualIncome.toLocaleString()} 元\n\n`;
    
    text += `💰 成本参数\n`;
    text += `• 资金成本: ${params.fundCostRate}%\n`;
    text += `• 税费率: ${params.taxRate}%\n`;
    text += `• 空置率: ${params.vacancyRate}%\n`;
    if (params.includeAuction) {
      text += `• 法拍费率: ${params.auctionFeeRate}%\n`;
    }
    text += `\n📈 合理买入价参考\n`;
    
    results.roiTable.forEach((row) => {
      const priceStr = `≈ ${Math.round(row.buyPrice).toLocaleString()} 元`;
      const auctionStr = row.auctionPrice
        ? ` (法拍: ≈ ${Math.round(row.auctionPrice).toLocaleString()} 元)`
        : "";
      text += `• ${row.roi}% ROI: ${priceStr}${auctionStr} - ${row.suggestion}\n`;
    });
    
    text += `\n💡 推荐买入区间: ${results.recommendedRange.min.toLocaleString()} ~ ${results.recommendedRange.max.toLocaleString()} 元`;
    
    navigator.clipboard.writeText(text);
  };

  // 重置参数
  const resetParams = () => {
    setParams({
      monthlyRent: 450,
      fundCostRate: 3,
      auctionFeeRate: 6,
      taxRate: 0,
      vacancyRate: 5,
      includeAuction: false,
    });
  };

  const updateParam = (key: keyof InvestmentParams, value: number | boolean) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const formatPrice = (price: number) => {
    return `≈ ${Math.round(price).toLocaleString()} 元`;
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case "excellent":
        return "bg-green-500";
      case "good":
        return "bg-emerald-400";
      case "warning":
        return "bg-blue-500";
      default:
        return "bg-gray-400";
    }
  };

  const getLevelBadge = (level: string) => {
    switch (level) {
      case "excellent":
        return <Badge className="bg-green-500">极佳</Badge>;
      case "good":
        return <Badge className="bg-emerald-500">良好</Badge>;
      case "warning":
        return <Badge className="bg-blue-500">优秀</Badge>;
      default:
        return <Badge variant="secondary">一般</Badge>;
    }
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <Home className="h-8 w-8 text-primary" />
          房产投资评估工具
        </h1>
        <p className="text-muted-foreground mt-2">
          根据租金收益和成本参数，计算合理的房产买入价格
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 左侧：参数输入 */}
        <div className="space-y-6">
          {/* 基础收益 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                基础收益
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="monthlyRent">月租金收益（元/月）</Label>
                <Input
                  id="monthlyRent"
                  type="number"
                  value={params.monthlyRent}
                  onChange={(e) => updateParam("monthlyRent", Number(e.target.value))}
                  className="text-lg"
                />
              </div>
              {results && (
                <div className="flex justify-between text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg">
                  <span>年租金收益</span>
                  <span className="font-semibold text-foreground">
                    {results.annualRent.toLocaleString()} 元/年
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 成本参数 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Percent className="h-5 w-5" />
                成本参数
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* 资金占用成本 */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <Label>资金占用成本</Label>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger>
                          <Info className="h-4 w-4 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="max-w-xs">
                            无风险收益率参考，如银行存款、国债利率等
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <span className="font-semibold text-primary">
                    {params.fundCostRate}%
                  </span>
                </div>
                <Slider
                  value={[params.fundCostRate]}
                  onValueChange={([v]) => updateParam("fundCostRate", v)}
                  min={1}
                  max={10}
                  step={0.5}
                />
              </div>

              {/* 税费率 */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <Label>税费率</Label>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger>
                          <Info className="h-4 w-4 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="max-w-xs">
                            房产税、增值税等持有期间可能产生的税费
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <span className="font-semibold text-primary">
                    {params.taxRate}%
                  </span>
                </div>
                <Slider
                  value={[params.taxRate]}
                  onValueChange={([v]) => updateParam("taxRate", v)}
                  min={0}
                  max={20}
                  step={1}
                />
              </div>

              {/* 空置率 */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <Label>空置率</Label>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger>
                          <Info className="h-4 w-4 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="max-w-xs">
                            预计房屋空置时间占比，影响实际租金收入
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <span className="font-semibold text-primary">
                    {params.vacancyRate}%
                  </span>
                </div>
                <Slider
                  value={[params.vacancyRate]}
                  onValueChange={([v]) => updateParam("vacancyRate", v)}
                  min={0}
                  max={30}
                  step={1}
                />
              </div>

              <Separator />

              {/* 法拍模式 */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>法拍模式</Label>
                  <p className="text-sm text-muted-foreground">
                    开启后计入法拍软件使用费
                  </p>
                </div>
                <Switch
                  checked={params.includeAuction}
                  onCheckedChange={(v) => updateParam("includeAuction", v)}
                />
              </div>

              {params.includeAuction && (
                <div className="space-y-3 animate-in slide-in-from-top-2">
                  <div className="flex justify-between items-center">
                    <Label>法拍软件使用费</Label>
                    <span className="font-semibold text-primary">
                      {params.auctionFeeRate}%
                    </span>
                  </div>
                  <Slider
                    value={[params.auctionFeeRate]}
                    onValueChange={([v]) => updateParam("auctionFeeRate", v)}
                    min={1}
                    max={15}
                    step={0.5}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* 操作按钮 */}
          <div className="flex gap-3">
            <Button variant="outline" onClick={resetParams} className="flex-1">
              <RotateCcw className="h-4 w-4 mr-2" />
              重置参数
            </Button>
            <Button onClick={copyResults} className="flex-1">
              <Copy className="h-4 w-4 mr-2" />
              复制结果
            </Button>
          </div>
        </div>

        {/* 右侧：评估结果 */}
        <div className="space-y-6">
          {results && (
            <>
              {/* 关键指标 */}
              <Card className="bg-gradient-to-br from-primary/5 to-primary/10">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    关键指标
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">净年收益</p>
                      <p className="text-2xl font-bold text-primary">
                        {results.netAnnualIncome.toLocaleString()}
                        <span className="text-sm font-normal ml-1">元</span>
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">资金成本线</p>
                      <p className="text-2xl font-bold">
                        {Math.round(results.fundCostLine).toLocaleString()}
                        <span className="text-sm font-normal ml-1">元</span>
                      </p>
                    </div>
                  </div>
                  <Separator className="my-4" />
                  <div className="space-y-1">
                    <p className="text-sm text-muted-foreground">推荐买入区间（5%-8% ROI）</p>
                    <p className="text-xl font-semibold text-green-600">
                      {results.recommendedRange.min.toLocaleString()} ~{" "}
                      {results.recommendedRange.max.toLocaleString()}
                      <span className="text-sm font-normal ml-1">元</span>
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* ROI表格 */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Calculator className="h-5 w-5" />
                    合理买入价参考
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {/* 表头 */}
                    <div className="grid grid-cols-12 gap-2 text-sm font-medium text-muted-foreground pb-2 border-b">
                      <div className="col-span-2">目标ROI</div>
                      <div className="col-span-4">合理买入价</div>
                      {params.includeAuction && (
                        <div className="col-span-3">法拍价上限</div>
                      )}
                      <div className={params.includeAuction ? "col-span-3" : "col-span-6"}>
                        投资建议
                      </div>
                    </div>

                    {/* 表格内容 */}
                    {results.roiTable.map((row, index) => (
                      <div
                        key={row.roi}
                        className={`grid grid-cols-12 gap-2 items-center py-3 px-2 rounded-lg transition-colors ${
                          row.roi >= 5 && row.roi <= 8
                            ? "bg-green-50 dark:bg-green-950/30"
                            : "hover:bg-muted/50"
                        }`}
                      >
                        <div className="col-span-2">
                          <Badge
                            variant={row.roi >= 5 ? "default" : "secondary"}
                            className="font-mono"
                          >
                            {row.roi}%
                          </Badge>
                        </div>
                        <div className="col-span-4 font-semibold">
                          {formatPrice(row.buyPrice)}
                        </div>
                        {params.includeAuction && row.auctionPrice && (
                          <div className="col-span-3 text-sm text-muted-foreground">
                            {formatPrice(row.auctionPrice)}
                          </div>
                        )}
                        <div
                          className={
                            params.includeAuction
                              ? "col-span-3 text-sm"
                              : "col-span-6 text-sm"
                          }
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2 h-2 rounded-full ${getLevelColor(
                                row.level
                              )}`}
                            />
                            {row.suggestion}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* 说明 */}
              <div className="text-sm text-muted-foreground bg-muted/30 p-4 rounded-lg">
                <p className="font-medium mb-2">💡 计算说明</p>
                <ul className="space-y-1 list-disc list-inside">
                  <li>净年收益 = 年租金 × (1 - 税费率 - 空置率)</li>
                  <li>合理买入价 = 净年收益 / 目标ROI</li>
                  <li>法拍价上限 = 合理买入价 / (1 + 法拍费率)</li>
                  <li>推荐买入区间为 5%-8% ROI 对应的价格范围</li>
                </ul>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
