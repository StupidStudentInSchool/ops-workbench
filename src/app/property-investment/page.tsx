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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Calculator,
  Info,
  TrendingUp,
  DollarSign,
  Percent,
  Home,
  Copy,
  RotateCcw,
  AlertTriangle,
  PiggyBank,
  Building2,
  Wallet,
  BarChart3,
  Landmark,
  Save,
  Bookmark,
  Trash2,
  ChevronDown,
  FileText,
  Receipt,
  CreditCard,
  Scale,
} from "lucide-react";

interface TaxParams {
  // 购买时税费
  housingFundRatio: number; // 契税比例
  isFirstHome: boolean; // 是否首套房
  isSecondHome: boolean; // 是否二套房
  housingArea: number; // 房屋面积（影响契税税率）
  
  // 持有期间税费
  propertyTaxRate: number; // 房产税税率
  propertyTaxBase: 'purchase' | 'rental'; // 房产税计税依据（购入价或租金）
  
  // 增值税相关
  propertyAge: number; // 房屋年限（影响增值税）
  is普通住宅: boolean; // 是否普通住宅
  
  // 个人所得税
  personalTaxRate: number; // 个税税率
  deductionRatio: number; // 费用扣除比例
  
  // 出售时税费
  expectedSellPrice: number; // 预期出售价格
  originalPurchasePrice: number; // 原始购入价
  sellCostRate: number; // 出售相关费用比例（中介费等）
}

interface InvestmentParams {
  // 基础收益
  monthlyRent: number;
  // 持有成本
  propertyFee: number; // 物业费（元/月/平米）
  propertyArea: number; // 房屋面积（平米）
  repairFund: number; // 维修基金（元/年）
  agencyFeeRate: number; // 中介费率（出租时）
  vacancyRate: number;
  // 资金成本
  fundCostRate: number;
  // 法拍
  includeAuction: boolean;
  auctionFeeRate: number;
  // 贷款
  includeLoan: boolean;
  downPaymentRatio: number; // 首付比例
  loanRate: number; // 贷款利率
  loanYears: number; // 贷款年限
  // 房价涨幅
  includeAppreciation: boolean;
  appreciationRate: number; // 房价年涨幅
  // 税务参数
  taxParams: TaxParams;
}

interface ROIRow {
  roi: number;
  buyPrice: number;
  purchaseTax: number; // 购买时税费
  auctionPrice: number | null;
  monthlyPayment: number | null;
  cashOnCashROI: number | null; // 现金回报率
  totalROI: number | null; // 包含增值的总回报率
  suggestion: string;
  level: "neutral" | "good" | "excellent" | "warning";
}

interface CostBreakdown {
  annualRent: number;
  propertyFeeYear: number;
  agencyFeeYear: number;
  propertyTaxYear: number;
  personalTaxYear: number;
  totalDeductions: number;
  netAnnualIncome: number;
  annualLoanPayment: number;
  actualCashFlow: number;
}

interface TaxBreakdown {
  // 购买时税费
  deedTax: number; // 契税
  valueAddedTax: number; // 增值税
  stampTax: number; // 印花税
  totalPurchaseTax: number; // 购买时总税费
  
  // 持有期间税费（每年）
  propertyTaxYear: number; // 房产税
  personalIncomeTaxYear: number; // 个人所得税（租金收入）
  totalAnnualTax: number; // 年度总税费
  
  // 出售时税费
  sellValueAddedTax: number; // 出售增值税
  sellPersonalTax: number; // 出售个税
  sellStampTax: number; // 出售印花税
  sellFee: number; // 出售费用
  totalSellTax: number; // 出售时总税费
}

interface SavedConfig {
  id: string;
  name: string;
  params: InvestmentParams;
  createdAt: string;
  updatedAt: string;
}

export default function PropertyInvestmentPage() {
  const [params, setParams] = useState<InvestmentParams>({
    monthlyRent: 0,
    propertyFee: 0,
    propertyArea: 0,
    repairFund: 0,
    agencyFeeRate: 0,
    vacancyRate: 0,
    fundCostRate: 0,
    includeAuction: false,
    auctionFeeRate: 0,
    includeLoan: false,
    downPaymentRatio: 0,
    loanRate: 0,
    loanYears: 0,
    includeAppreciation: false,
    appreciationRate: 0,
    taxParams: {
      housingFundRatio: 0,
      isFirstHome: false,
      isSecondHome: false,
      housingArea: 0,
      propertyTaxRate: 0,
      propertyTaxBase: 'purchase',
      propertyAge: 0,
      is普通住宅: false,
      personalTaxRate: 0,
      deductionRatio: 0,
      expectedSellPrice: 0,
      originalPurchasePrice: 0,
      sellCostRate: 0,
    },
  });

  const [activeTab, setActiveTab] = useState("basic");
  const [costBreakdown, setCostBreakdown] = useState<CostBreakdown | null>(null);
  const [taxBreakdown, setTaxBreakdown] = useState<TaxBreakdown | null>(null);
  const [results, setResults] = useState<{
    fundCostLine: number;
    roiTable: ROIRow[];
    recommendedRange: { min: number; max: number };
    riskWarnings: string[];
  } | null>(null);

  // 保存配置相关状态
  const [savedConfigs, setSavedConfigs] = useState<SavedConfig[]>([]);
  const [configName, setConfigName] = useState("");
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);

  // 从 API 加载保存的配置
  useEffect(() => {
    const loadConfigs = async () => {
      try {
        const token = localStorage.getItem("auth_token");
        if (!token) {
          const saved = localStorage.getItem("property-investment-configs");
          if (saved) {
            setSavedConfigs(JSON.parse(saved));
          }
          return;
        }

        const response = await fetch("/api/property-configs", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          const configs = data.configs.map((c: { id: number; name: string; config: InvestmentParams; created_at: string; updated_at: string }) => ({
            id: c.id.toString(),
            name: c.name,
            params: c.config,
            createdAt: c.created_at,
            updatedAt: c.updated_at,
          }));
          setSavedConfigs(configs);
        } else {
          const saved = localStorage.getItem("property-investment-configs");
          if (saved) {
            setSavedConfigs(JSON.parse(saved));
          }
        }
      } catch (e) {
        console.error("Failed to load saved configs:", e);
        const saved = localStorage.getItem("property-investment-configs");
        if (saved) {
          setSavedConfigs(JSON.parse(saved));
        }
      }
    };

    loadConfigs();
  }, []);

  // 保存当前配置
  const handleSaveConfig = async () => {
    if (!configName.trim()) return;
    
    const now = new Date().toISOString();
    
    try {
      const token = localStorage.getItem("auth_token");
      if (!token) {
        const newConfig: SavedConfig = {
          id: Date.now().toString(),
          name: configName.trim(),
          params: { ...params },
          createdAt: now,
          updatedAt: now,
        };
        const updatedConfigs = [...savedConfigs, newConfig];
        setSavedConfigs(updatedConfigs);
        localStorage.setItem("property-investment-configs", JSON.stringify(updatedConfigs));
        setConfigName("");
        setIsSaveDialogOpen(false);
        return;
      }

      const response = await fetch("/api/property-configs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: configName.trim(),
          config: params,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const newConfig: SavedConfig = {
          id: data.id.toString(),
          name: configName.trim(),
          params: { ...params },
          createdAt: now,
          updatedAt: now,
        };
        setSavedConfigs([...savedConfigs, newConfig]);
        setConfigName("");
        setIsSaveDialogOpen(false);
      } else {
        throw new Error("Failed to save config");
      }
    } catch (e) {
      console.error("Failed to save config:", e);
      const newConfig: SavedConfig = {
        id: Date.now().toString(),
        name: configName.trim(),
        params: { ...params },
        createdAt: now,
        updatedAt: now,
      };
      const updatedConfigs = [...savedConfigs, newConfig];
      setSavedConfigs(updatedConfigs);
      localStorage.setItem("property-investment-configs", JSON.stringify(updatedConfigs));
      setConfigName("");
      setIsSaveDialogOpen(false);
    }
  };

  // 加载配置
  const handleLoadConfig = (config: SavedConfig) => {
    setParams(config.params);
  };

  // 删除配置
  const handleDeleteConfig = async (id: string) => {
    try {
      const token = localStorage.getItem("auth_token");
      if (!token) {
        const updatedConfigs = savedConfigs.filter(c => c.id !== id);
        setSavedConfigs(updatedConfigs);
        localStorage.setItem("property-investment-configs", JSON.stringify(updatedConfigs));
        return;
      }

      const response = await fetch(`/api/property-configs?id=${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        setSavedConfigs(savedConfigs.filter(c => c.id !== id));
      } else {
        throw new Error("Failed to delete config");
      }
    } catch (e) {
      console.error("Failed to delete config:", e);
      const updatedConfigs = savedConfigs.filter(c => c.id !== id);
      setSavedConfigs(updatedConfigs);
      localStorage.setItem("property-investment-configs", JSON.stringify(updatedConfigs));
    }
  };

  // 更新配置（覆盖保存）
  const handleUpdateConfig = async (id: string) => {
    const now = new Date().toISOString();
    
    try {
      const token = localStorage.getItem("auth_token");
      if (!token) {
        const updatedConfigs = savedConfigs.map(c => 
          c.id === id 
            ? { ...c, params: { ...params }, updatedAt: now }
            : c
        );
        setSavedConfigs(updatedConfigs);
        localStorage.setItem("property-investment-configs", JSON.stringify(updatedConfigs));
        return;
      }

      const response = await fetch("/api/property-configs", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: parseInt(id),
          config: params,
        }),
      });

      if (response.ok) {
        const updatedConfigs = savedConfigs.map(c => 
          c.id === id 
            ? { ...c, params: { ...params }, updatedAt: now }
            : c
        );
        setSavedConfigs(updatedConfigs);
      } else {
        throw new Error("Failed to update config");
      }
    } catch (e) {
      console.error("Failed to update config:", e);
      const updatedConfigs = savedConfigs.map(c => 
        c.id === id 
          ? { ...c, params: { ...params }, updatedAt: now }
          : c
      );
      setSavedConfigs(updatedConfigs);
      localStorage.setItem("property-investment-configs", JSON.stringify(updatedConfigs));
    }
  };

  // 计算等额本息月供
  const calculateMonthlyPayment = (principal: number, annualRate: number, years: number) => {
    const monthlyRate = annualRate / 100 / 12;
    const months = years * 12;
    if (monthlyRate === 0) return principal / months;
    return principal * monthlyRate * Math.pow(1 + monthlyRate, months) / (Math.pow(1 + monthlyRate, months) - 1);
  };

  // 根据条件计算契税税率
  const calculateDeedTaxRate = (price: number): number => {
    const { housingArea, isFirstHome, isSecondHome } = params.taxParams;
    
    if (isFirstHome) {
      if (housingArea < 90) return 1;
      if (housingArea <= 144) return 1.5;
      return 3;
    }
    if (isSecondHome) {
      return 3; // 二套房通常统一按3%
    }
    return 3; // 默认3%
  };

  // 根据条件计算增值税
  const calculateVAT = (price: number, isPurchase: boolean = true): number => {
    const { propertyAge, is普通住宅 } = params.taxParams;
    
    // 购买时：满2年普通住宅免征增值税
    if (isPurchase) {
      if (propertyAge >= 2 && is普通住宅) return 0;
      return price * 0.05; // 增值税率5%
    }
    
    // 出售时
    if (propertyAge >= 2 && is普通住宅) return 0;
    return price * 0.05;
  };

  // 计算个税（租金收入）
  const calculatePersonalIncomeTax = (annualRent: number): number => {
    const { personalTaxRate, deductionRatio } = params.taxParams;
    const taxableIncome = annualRent * (1 - deductionRatio / 100);
    return taxableIncome * (personalTaxRate / 100);
  };

  // 计算房产税
  const calculatePropertyTax = (purchasePrice: number): number => {
    const { propertyTaxRate, propertyTaxBase } = params.taxParams;
    
    if (propertyTaxBase === 'purchase') {
      return purchasePrice * (propertyTaxRate / 100) * 0.7; // 通常按评估价70%计算
    } else {
      const annualRent = params.monthlyRent * 12;
      return annualRent * 12; // 按租金12%计算（简化）
    }
  };

  // 计算出售时个税
  const calculateSellPersonalTax = (buyPrice: number): number => {
    const { expectedSellPrice, originalPurchasePrice, sellCostRate } = params.taxParams;
    const sellPrice = expectedSellPrice || buyPrice * 1.1; // 默认增值10%
    const originalPrice = originalPurchasePrice || buyPrice;
    const profit = sellPrice - originalPrice - sellPrice * (sellCostRate / 100);
    
    if (profit <= 0) return 0;
    return profit * 0.2; // 财产转让所得税率20%
  };

  // 计算逻辑
  const calculateInvestment = () => {
    const annualRent = params.monthlyRent * 12;
    
    // 持有成本计算
    const propertyFeeYear = params.propertyFee * params.propertyArea * 12;
    const agencyFeeYear = params.monthlyRent * (params.agencyFeeRate / 100) * 12;
    const vacancyLoss = annualRent * (params.vacancyRate / 100);
    
    // 税费计算（使用基准价计算）
    const basePrice = annualRent / 0.05; // 使用5% ROI作为基准价
    const propertyTaxYear = calculatePropertyTax(basePrice);
    const personalTaxYear = calculatePersonalIncomeTax(annualRent);
    
    // 总扣除额
    const totalDeductions = propertyFeeYear + params.repairFund + agencyFeeYear + vacancyLoss + propertyTaxYear + personalTaxYear;
    
    // 净年收益 = 年租金 - 持有成本
    const netAnnualIncome = annualRent - totalDeductions;
    
    // 资金成本线
    const fundCostLine = netAnnualIncome / (params.fundCostRate / 100);
    
    // 收集风险提示
    const riskWarnings: string[] = [];
    if (params.vacancyRate > 10) {
      riskWarnings.push(`空置率较高（${params.vacancyRate}%），可能影响现金流稳定性`);
    }
    if (params.propertyFee * params.propertyArea > params.monthlyRent * 0.3) {
      riskWarnings.push(`物业费占租金比例较高，需关注持有成本`);
    }
    if (params.includeLoan && params.loanRate > 5) {
      riskWarnings.push(`贷款利率较高（${params.loanRate}%），月供压力大`);
    }
    if (netAnnualIncome < annualRent * 0.5) {
      riskWarnings.push(`净收益率低于50%，需关注成本结构`);
    }

    // ROI表格
    const roiLevels = [3, 4, 5, 6, 8, 10];
    const roiTable: ROIRow[] = roiLevels.map((roi) => {
      // 计算购买时税费（使用基准价估算）
      const estimatedPrice = netAnnualIncome / (roi / 100);
      const estimatedDeedTaxRate = calculateDeedTaxRate(estimatedPrice);
      const estimatedDeedTax = estimatedPrice * (estimatedDeedTaxRate / 100);
      const estimatedVAT = calculateVAT(estimatedPrice, true);
      const estimatedStampTax = estimatedPrice * 0.0005;
      const estimatedPurchaseTax = estimatedDeedTax + estimatedVAT + estimatedStampTax;
      
      // 合理买入价 = 净年收益 / ROI - 购买时税费
      const buyPrice = estimatedPrice - estimatedPurchaseTax;
      const auctionPrice = params.includeAuction
        ? buyPrice / (1 + params.auctionFeeRate / 100)
        : null;
      
      // 贷款计算
      let monthlyPayment: number | null = null;
      let cashOnCashROI: number | null = null;
      let totalROI: number | null = null;
      
      if (params.includeLoan) {
        const downPayment = buyPrice * (params.downPaymentRatio / 100);
        const loanAmount = buyPrice - downPayment;
        monthlyPayment = calculateMonthlyPayment(loanAmount, params.loanRate, params.loanYears);
        const annualLoanPayment = monthlyPayment * 12;
        
        // 现金回报率 = (净年收益 - 年月供) / 首付
        const actualCashFlow = netAnnualIncome - annualLoanPayment;
        cashOnCashROI = actualCashFlow / downPayment * 100;
        
        // 包含增值的总回报率
        if (params.includeAppreciation) {
          const appreciationGain = buyPrice * (params.appreciationRate / 100);
          totalROI = (actualCashFlow + appreciationGain) / downPayment * 100;
        }
      }
      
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
      
      return { 
        roi, 
        buyPrice, 
        purchaseTax: estimatedPurchaseTax,
        auctionPrice, 
        monthlyPayment,
        cashOnCashROI,
        totalROI,
        suggestion, 
        level 
      };
    });
    
    // 推荐买入区间（5%-8% ROI），考虑购买时税费
    const calcPriceWithTax = (roiRate: number) => {
      const estimatedPrice = netAnnualIncome / roiRate;
      const estimatedDeedTaxRate = calculateDeedTaxRate(estimatedPrice);
      const estimatedDeedTax = estimatedPrice * (estimatedDeedTaxRate / 100);
      const estimatedVAT = calculateVAT(estimatedPrice, true);
      const estimatedStampTax = estimatedPrice * 0.0005;
      const estimatedPurchaseTax = estimatedDeedTax + estimatedVAT + estimatedStampTax;
      return Math.round(estimatedPrice - estimatedPurchaseTax);
    };
    
    const recommendedRange = {
      min: calcPriceWithTax(0.08),
      max: calcPriceWithTax(0.05),
    };
    
    // 计算税费明细（使用推荐区间中间价）
    const midPrice = (recommendedRange.min + recommendedRange.max) / 2;
    const deedTaxRate = calculateDeedTaxRate(midPrice);
    const deedTax = midPrice * (deedTaxRate / 100);
    const purchaseVAT = calculateVAT(midPrice, true);
    const stampTax = midPrice * 0.0005; // 印花税0.05%
    const sellVAT = calculateVAT(midPrice, false);
    const sellPersonalTax = calculateSellPersonalTax(midPrice);
    const sellStampTax = midPrice * 0.0005;
    const sellFee = midPrice * (params.taxParams.sellCostRate / 100);
    
    setCostBreakdown({
      annualRent,
      propertyFeeYear,
      agencyFeeYear,
      propertyTaxYear,
      personalTaxYear,
      totalDeductions,
      netAnnualIncome,
      annualLoanPayment: 0,
      actualCashFlow: netAnnualIncome,
    });
    
    setTaxBreakdown({
      deedTax,
      valueAddedTax: purchaseVAT,
      stampTax,
      totalPurchaseTax: deedTax + purchaseVAT + stampTax,
      propertyTaxYear,
      personalIncomeTaxYear: personalTaxYear,
      totalAnnualTax: propertyTaxYear + personalTaxYear,
      sellValueAddedTax: sellVAT,
      sellPersonalTax,
      sellStampTax,
      sellFee,
      totalSellTax: sellVAT + sellPersonalTax + sellStampTax + sellFee,
    });
    
    setResults({
      fundCostLine,
      roiTable,
      recommendedRange,
      riskWarnings,
    });
  };

  // 参数变化时自动计算
  useEffect(() => {
    calculateInvestment();
  }, [params]);

  // 复制结果
  const copyResults = () => {
    if (!results || !costBreakdown || !taxBreakdown) return;
    
    let text = `🏠 房产投资评估报告\n\n`;
    text += `📊 基础收益\n`;
    text += `• 月租金: ${params.monthlyRent} 元\n`;
    text += `• 年租金: ${costBreakdown.annualRent.toLocaleString()} 元\n`;
    text += `• 净年收益: ${costBreakdown.netAnnualIncome.toLocaleString()} 元\n\n`;
    
    text += `💰 持有成本明细\n`;
    text += `• 物业费: ${costBreakdown.propertyFeeYear.toLocaleString()} 元/年\n`;
    text += `• 维修基金: ${params.repairFund.toLocaleString()} 元/年\n`;
    text += `• 中介费: ${costBreakdown.agencyFeeYear.toLocaleString()} 元/年\n`;
    text += `• 空置损失: ${(costBreakdown.annualRent * params.vacancyRate / 100).toLocaleString()} 元/年\n`;
    text += `• 房产税: ${costBreakdown.propertyTaxYear.toLocaleString()} 元/年\n`;
    text += `• 个税: ${costBreakdown.personalTaxYear.toLocaleString()} 元/年\n`;
    text += `• 成本合计: ${costBreakdown.totalDeductions.toLocaleString()} 元/年\n\n`;
    
    text += `📋 税费明细\n`;
    text += `• 购买时契税: ${taxBreakdown.deedTax.toLocaleString()} 元\n`;
    text += `• 购买时增值税: ${taxBreakdown.valueAddedTax.toLocaleString()} 元\n`;
    text += `• 购买时印花税: ${taxBreakdown.stampTax.toLocaleString()} 元\n`;
    text += `• 购买总税费: ${taxBreakdown.totalPurchaseTax.toLocaleString()} 元\n\n`;
    
    text += `📈 合理买入价参考\n`;
    results.roiTable.forEach((row) => {
      const priceStr = `≈ ${Math.round(row.buyPrice).toLocaleString()} 元`;
      text += `• ${row.roi}% ROI: ${priceStr} - ${row.suggestion}\n`;
    });
    
    text += `\n💡 推荐买入区间: ${results.recommendedRange.min.toLocaleString()} ~ ${results.recommendedRange.max.toLocaleString()} 元`;
    
    navigator.clipboard.writeText(text);
  };

  // 重置参数
  const resetParams = () => {
    setParams({
      monthlyRent: 0,
      propertyFee: 0,
      propertyArea: 0,
      repairFund: 0,
      agencyFeeRate: 0,
      vacancyRate: 0,
      fundCostRate: 0,
      includeAuction: false,
      auctionFeeRate: 0,
      includeLoan: false,
      downPaymentRatio: 0,
      loanRate: 0,
      loanYears: 0,
      includeAppreciation: false,
      appreciationRate: 0,
      taxParams: {
        housingFundRatio: 0,
        isFirstHome: false,
        isSecondHome: false,
        housingArea: 0,
        propertyTaxRate: 0,
        propertyTaxBase: 'purchase',
        propertyAge: 0,
        is普通住宅: false,
        personalTaxRate: 0,
        deductionRatio: 0,
        expectedSellPrice: 0,
        originalPurchasePrice: 0,
        sellCostRate: 0,
      },
    });
  };

  const updateParam = <K extends keyof InvestmentParams>(key: K, value: InvestmentParams[K]) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const updateTaxParam = <K extends keyof TaxParams>(key: K, value: TaxParams[K]) => {
    setParams((prev) => ({
      ...prev,
      taxParams: { ...prev.taxParams, [key]: value },
    }));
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

  return (
    <div className="container mx-auto py-8 px-4 max-w-7xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <Home className="h-8 w-8 text-primary" />
          房产投资评估工具
        </h1>
        <p className="text-muted-foreground mt-2">
          综合评估房产投资价值，包含完整税费计算（契税、增值税、个税、房产税）
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {/* 左侧：参数输入 */}
        <div className="xl:col-span-1 space-y-4">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid grid-cols-4 w-full">
              <TabsTrigger value="basic" className="text-xs">基础</TabsTrigger>
              <TabsTrigger value="tax" className="text-xs">税费</TabsTrigger>
              <TabsTrigger value="loan" className="text-xs">贷款</TabsTrigger>
              <TabsTrigger value="more" className="text-xs">更多</TabsTrigger>
            </TabsList>

            <TabsContent value="basic" className="space-y-4 mt-4">
              {/* 基础收益 */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <DollarSign className="h-4 w-4" />
                    租金收益
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-2">
                    <Label htmlFor="monthlyRent" className="text-sm">月租金（元/月）</Label>
                    <Input
                      id="monthlyRent"
                      type="number"
                      value={params.monthlyRent}
                      onChange={(e) => updateParam("monthlyRent", Number(e.target.value))}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* 持有成本 */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Building2 className="h-4 w-4" />
                    持有成本
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label className="text-sm">物业费（元/㎡/月）</Label>
                      <Input
                        type="number"
                        value={params.propertyFee}
                        onChange={(e) => updateParam("propertyFee", Number(e.target.value))}
                        step="0.5"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">面积（㎡）</Label>
                      <Input
                        type="number"
                        value={params.propertyArea}
                        onChange={(e) => updateParam("propertyArea", Number(e.target.value))}
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label className="text-sm">维修基金（元/年）</Label>
                    <Input
                      type="number"
                      value={params.repairFund}
                      onChange={(e) => updateParam("repairFund", Number(e.target.value))}
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <Label className="text-sm">空置率</Label>
                      <span className="text-sm font-medium text-primary">{params.vacancyRate}%</span>
                    </div>
                    <Slider
                      value={[params.vacancyRate]}
                      onValueChange={([v]) => updateParam("vacancyRate", v)}
                      min={0}
                      max={30}
                      step={1}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* 资金成本 */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <PiggyBank className="h-4 w-4" />
                    资金成本
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <Label className="text-sm">资金占用成本</Label>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger>
                              <Info className="h-3 w-3 text-muted-foreground" />
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="max-w-xs text-xs">
                                无风险收益率参考，如银行存款、国债利率等
                              </p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                      <span className="text-sm font-medium text-primary">{params.fundCostRate}%</span>
                    </div>
                    <Slider
                      value={[params.fundCostRate]}
                      onValueChange={([v]) => updateParam("fundCostRate", v)}
                      min={1}
                      max={10}
                      step={0.5}
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* 税费设置 */}
            <TabsContent value="tax" className="space-y-4 mt-4">
              {/* 契税设置 */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Receipt className="h-4 w-4" />
                    契税设置
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">首套房</Label>
                    <Switch
                      checked={params.taxParams.isFirstHome}
                      onCheckedChange={(v) => {
                        updateTaxParam("isFirstHome", v);
                        updateTaxParam("isSecondHome", !v);
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">二套房</Label>
                    <Switch
                      checked={params.taxParams.isSecondHome}
                      onCheckedChange={(v) => {
                        updateTaxParam("isSecondHome", v);
                        updateTaxParam("isFirstHome", !v);
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm">房屋面积（㎡）</Label>
                    <Input
                      type="number"
                      value={params.taxParams.housingArea}
                      onChange={(e) => updateTaxParam("housingArea", Number(e.target.value))}
                    />
                  </div>
                  <div className="text-xs text-muted-foreground p-2 bg-muted/50 rounded">
                    <p><strong>契税税率规则：</strong></p>
                    <p>• 首套房：&lt;90㎡ 1%，90-144㎡ 1.5%，&gt;144㎡ 3%</p>
                    <p>• 二套房：统一 3%</p>
                  </div>
                </CardContent>
              </Card>

              {/* 增值税设置 */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <CreditCard className="h-4 w-4" />
                    增值税设置
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-2">
                    <Label className="text-sm">房屋年限（年）</Label>
                    <Input
                      type="number"
                      value={params.taxParams.propertyAge}
                      onChange={(e) => updateTaxParam("propertyAge", Number(e.target.value))}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">普通住宅</Label>
                    <Switch
                      checked={params.taxParams.is普通住宅}
                      onCheckedChange={(v) => updateTaxParam("is普通住宅", v)}
                    />
                  </div>
                  <div className="text-xs text-muted-foreground p-2 bg-muted/50 rounded">
                    <p><strong>增值税规则：</strong></p>
                    <p>• 满2年普通住宅：免征增值税</p>
                    <p>• 不满2年或非普通住宅：按5%征收</p>
                  </div>
                </CardContent>
              </Card>

              {/* 个税设置 */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    个税设置
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <Label className="text-sm">个税税率</Label>
                      <span className="text-sm font-medium text-primary">{params.taxParams.personalTaxRate}%</span>
                    </div>
                    <Slider
                      value={[params.taxParams.personalTaxRate]}
                      onValueChange={([v]) => updateTaxParam("personalTaxRate", v)}
                      min={0}
                      max={20}
                      step={1}
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <Label className="text-sm">费用扣除比例</Label>
                      <span className="text-sm font-medium text-primary">{params.taxParams.deductionRatio}%</span>
                    </div>
                    <Slider
                      value={[params.taxParams.deductionRatio]}
                      onValueChange={([v]) => updateTaxParam("deductionRatio", v)}
                      min={0}
                      max={40}
                      step={5}
                    />
                  </div>
                  <div className="text-xs text-muted-foreground p-2 bg-muted/50 rounded">
                    <p><strong>个税计算：</strong></p>
                    <p>应纳税所得额 = 租金收入 × (1 - 扣除比例)</p>
                    <p>应缴税额 = 应纳税所得额 × 税率</p>
                  </div>
                </CardContent>
              </Card>

              {/* 房产税设置 */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Scale className="h-4 w-4" />
                    房产税设置
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <Label className="text-sm">税率</Label>
                      <span className="text-sm font-medium text-primary">{params.taxParams.propertyTaxRate}%</span>
                    </div>
                    <Slider
                      value={[params.taxParams.propertyTaxRate]}
                      onValueChange={([v]) => updateTaxParam("propertyTaxRate", v)}
                      min={0.4}
                      max={2}
                      step={0.1}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm">计税依据</Label>
                    <div className="flex gap-2">
                      <Button
                        variant={params.taxParams.propertyTaxBase === 'purchase' ? "default" : "outline"}
                        size="sm"
                        onClick={() => updateTaxParam("propertyTaxBase", 'purchase')}
                        className="flex-1"
                      >
                        购入价
                      </Button>
                      <Button
                        variant={params.taxParams.propertyTaxBase === 'rental' ? "default" : "outline"}
                        size="sm"
                        onClick={() => updateTaxParam("propertyTaxBase", 'rental')}
                        className="flex-1"
                      >
                        租金
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="loan" className="space-y-4 mt-4">
              {/* 贷款计算 */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Landmark className="h-4 w-4" />
                    贷款计算
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">启用贷款计算</Label>
                    <Switch
                      checked={params.includeLoan}
                      onCheckedChange={(v) => updateParam("includeLoan", v)}
                    />
                  </div>

                  {params.includeLoan && (
                    <div className="space-y-3 pt-2">
                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <Label className="text-sm">首付比例</Label>
                          <span className="text-sm font-medium text-primary">{params.downPaymentRatio}%</span>
                        </div>
                        <Slider
                          value={[params.downPaymentRatio]}
                          onValueChange={([v]) => updateParam("downPaymentRatio", v)}
                          min={20}
                          max={70}
                          step={5}
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <Label className="text-sm">贷款利率</Label>
                          <span className="text-sm font-medium text-primary">{params.loanRate}%</span>
                        </div>
                        <Slider
                          value={[params.loanRate]}
                          onValueChange={([v]) => updateParam("loanRate", v)}
                          min={3}
                          max={7}
                          step={0.1}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label className="text-sm">贷款年限</Label>
                        <div className="flex gap-2">
                          {[20, 25, 30].map((year) => (
                            <Button
                              key={year}
                              variant={params.loanYears === year ? "default" : "outline"}
                              size="sm"
                              onClick={() => updateParam("loanYears", year)}
                              className="flex-1"
                            >
                              {year}年
                            </Button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* 房价涨幅 */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <BarChart3 className="h-4 w-4" />
                    房价涨幅
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">考虑房价增值</Label>
                    <Switch
                      checked={params.includeAppreciation}
                      onCheckedChange={(v) => updateParam("includeAppreciation", v)}
                    />
                  </div>

                  {params.includeAppreciation && (
                    <div className="space-y-2 pt-2">
                      <div className="flex justify-between items-center">
                        <Label className="text-sm">预期年涨幅</Label>
                        <span className="text-sm font-medium text-primary">{params.appreciationRate}%</span>
                      </div>
                      <Slider
                        value={[params.appreciationRate]}
                        onValueChange={([v]) => updateParam("appreciationRate", v)}
                        min={-5}
                        max={15}
                        step={1}
                      />
                      <p className="text-xs text-muted-foreground">
                        含房价增值的总回报率将显示在结果中
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="more" className="space-y-4 mt-4">
              {/* 中介费 */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Wallet className="h-4 w-4" />
                    中介费用
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <Label className="text-sm">出租中介费率</Label>
                      <span className="text-sm font-medium text-primary">{params.agencyFeeRate}%</span>
                    </div>
                    <Slider
                      value={[params.agencyFeeRate]}
                      onValueChange={([v]) => updateParam("agencyFeeRate", v)}
                      min={0}
                      max={16.67}
                      step={0.5}
                    />
                    <p className="text-xs text-muted-foreground">
                      8.33% ≈ 1个月租金/年
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* 法拍模式 */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    法拍模式
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">启用法拍计算</Label>
                    <Switch
                      checked={params.includeAuction}
                      onCheckedChange={(v) => updateParam("includeAuction", v)}
                    />
                  </div>

                  {params.includeAuction && (
                    <div className="space-y-2 pt-2">
                      <div className="flex justify-between items-center">
                        <Label className="text-sm">法拍软件使用费</Label>
                        <span className="text-sm font-medium text-primary">{params.auctionFeeRate}%</span>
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
            </TabsContent>
          </Tabs>

          {/* 操作按钮 */}
          <div className="flex gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="flex-1">
                  <Bookmark className="h-4 w-4 mr-2" />
                  配置方案
                  <ChevronDown className="h-4 w-4 ml-1" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-72">
                <DropdownMenuLabel>已保存的配置</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {savedConfigs.length === 0 ? (
                  <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                    暂无保存的配置
                  </div>
                ) : (
                  savedConfigs.map((config) => (
                    <DropdownMenuItem
                      key={config.id}
                      className="flex items-center justify-between p-2"
                      onSelect={(e) => {
                        e.preventDefault();
                      }}
                    >
                      <div 
                        className="flex-1 cursor-pointer"
                        onClick={() => handleLoadConfig(config)}
                      >
                        <div className="font-medium">{config.name}</div>
                        <div className="text-xs text-muted-foreground">
                          月租 {config.params.monthlyRent}元 · 面积 {config.params.propertyArea}㎡
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteConfig(config.id);
                        }}
                      >
                        <Trash2 className="h-3 w-3 text-destructive" />
                      </Button>
                    </DropdownMenuItem>
                  ))
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            
            <Dialog open={isSaveDialogOpen} onOpenChange={setIsSaveDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" className="flex-1">
                  <Save className="h-4 w-4 mr-2" />
                  保存
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>保存当前配置</DialogTitle>
                  <DialogDescription>
                    为当前配置方案命名，方便下次快速加载
                  </DialogDescription>
                </DialogHeader>
                <div className="py-4">
                  <Label htmlFor="configName">配置名称</Label>
                  <Input
                    id="configName"
                    value={configName}
                    onChange={(e) => setConfigName(e.target.value)}
                    placeholder="例如：海淀区50平小户型"
                    className="mt-2"
                  />
                  <div className="mt-3 text-sm text-muted-foreground">
                    <p>当前配置摘要：</p>
                    <ul className="mt-1 space-y-0.5">
                      <li>• 月租金：{params.monthlyRent} 元</li>
                      <li>• 房屋面积：{params.propertyArea} ㎡</li>
                      <li>• 物业费：{params.propertyFee} 元/㎡/月</li>
                      <li>• 贷款：{params.includeLoan ? `${params.downPaymentRatio}%首付，${params.loanRate}%利率` : '无'}</li>
                    </ul>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsSaveDialogOpen(false)}>
                    取消
                  </Button>
                  <Button onClick={handleSaveConfig} disabled={!configName.trim()}>
                    保存配置
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
          
          <div className="flex gap-3">
            <Button variant="outline" onClick={resetParams} className="flex-1">
              <RotateCcw className="h-4 w-4 mr-2" />
              重置
            </Button>
            <Button onClick={copyResults} className="flex-1">
              <Copy className="h-4 w-4 mr-2" />
              复制
            </Button>
          </div>
        </div>

        {/* 右侧：评估结果 */}
        <div className="xl:col-span-3 space-y-4">
          {costBreakdown && results && taxBreakdown && (
            <>
              {/* 费用汇总面板 */}
              <Card className="bg-gradient-to-br from-muted/50 to-muted">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Calculator className="h-4 w-4" />
                    费用汇总
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">年租金收益</p>
                      <p className="text-lg font-bold text-green-600">
                        +{costBreakdown.annualRent.toLocaleString()}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">物业费</p>
                      <p className="text-lg font-bold text-red-500">
                        -{costBreakdown.propertyFeeYear.toLocaleString()}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">维修基金</p>
                      <p className="text-lg font-bold text-red-500">
                        -{params.repairFund.toLocaleString()}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">房产税</p>
                      <p className="text-lg font-bold text-red-500">
                        -{costBreakdown.propertyTaxYear.toLocaleString()}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">个税</p>
                      <p className="text-lg font-bold text-red-500">
                        -{costBreakdown.personalTaxYear.toLocaleString()}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">其他成本</p>
                      <p className="text-lg font-bold text-red-500">
                        -{Math.round(costBreakdown.totalDeductions - costBreakdown.propertyFeeYear - params.repairFund - costBreakdown.propertyTaxYear - costBreakdown.personalTaxYear).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <Separator className="my-3" />
                  <div className="flex justify-between items-center">
                    <span className="font-medium">净年收益</span>
                    <span className="text-xl font-bold text-primary">
                      {costBreakdown.netAnnualIncome.toLocaleString()} 元/年
                    </span>
                  </div>
                </CardContent>
              </Card>

              {/* 税费明细卡片 */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 购买时税费 */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <CreditCard className="h-4 w-4" />
                      购买时税费
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <p className="text-xs text-muted-foreground mb-2">基于推荐买入区间：{results.recommendedRange.min.toLocaleString()} ~ {results.recommendedRange.max.toLocaleString()} 元</p>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">契税</span>
                      <span>{taxBreakdown.deedTax.toLocaleString()} 元</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">增值税</span>
                      <span>{taxBreakdown.valueAddedTax.toLocaleString()} 元</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">印花税</span>
                      <span>{taxBreakdown.stampTax.toLocaleString()} 元</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between font-medium">
                      <span>合计</span>
                      <span className="text-red-500">{taxBreakdown.totalPurchaseTax.toLocaleString()} 元</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      税费随买入价格变化：价格越高，税费越高
                    </p>
                  </CardContent>
                </Card>

                {/* 持有期间税费 */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      持有期间税费（年）
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">房产税</span>
                      <span>{taxBreakdown.propertyTaxYear.toLocaleString()} 元</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">个税（租金）</span>
                      <span>{taxBreakdown.personalIncomeTaxYear.toLocaleString()} 元</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between font-medium">
                      <span>年税费合计</span>
                      <span className="text-orange-500">{taxBreakdown.totalAnnualTax.toLocaleString()} 元</span>
                    </div>
                  </CardContent>
                </Card>

                {/* 出售时税费 */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Receipt className="h-4 w-4" />
                      出售时税费（估算）
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">增值税</span>
                      <span>{taxBreakdown.sellValueAddedTax.toLocaleString()} 元</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">个税（增值）</span>
                      <span>{taxBreakdown.sellPersonalTax.toLocaleString()} 元</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">印花税</span>
                      <span>{taxBreakdown.sellStampTax.toLocaleString()} 元</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">中介费</span>
                      <span>{taxBreakdown.sellFee.toLocaleString()} 元</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between font-medium">
                      <span>合计</span>
                      <span className="text-purple-500">{taxBreakdown.totalSellTax.toLocaleString()} 元</span>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* 关键指标 */}
              <div className="grid grid-cols-2 gap-4">
                <Card className="bg-gradient-to-br from-primary/5 to-primary/10">
                  <CardContent className="pt-4">
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">资金成本线</p>
                      <p className="text-2xl font-bold">
                        {Math.round(results.fundCostLine).toLocaleString()}
                        <span className="text-sm font-normal ml-1">元</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        买入价高于此值，回报率低于资金成本
                      </p>
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-green-500/5 to-green-500/10">
                  <CardContent className="pt-4">
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">推荐买入区间</p>
                      <p className="text-xl font-bold text-green-600">
                        {results.recommendedRange.min.toLocaleString()} ~ {results.recommendedRange.max.toLocaleString()}
                        <span className="text-sm font-normal ml-1">元</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        5%-8% ROI 对应价格
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* 风险提示 */}
              {results.riskWarnings.length > 0 && (
                <Card className="border-yellow-200 bg-yellow-50 dark:bg-yellow-950/20">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2 text-yellow-700 dark:text-yellow-400">
                      <AlertTriangle className="h-4 w-4" />
                      风险提示
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-1">
                      {results.riskWarnings.map((warning, index) => (
                        <li key={index} className="text-sm text-yellow-700 dark:text-yellow-300 flex items-start gap-2">
                          <span className="text-yellow-500">•</span>
                          {warning}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              {/* ROI表格 */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" />
                    合理买入价参考
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="text-xs text-muted-foreground border-b">
                          <th className="text-left pb-2">目标ROI</th>
                          <th className="text-left pb-2">合理买入价</th>
                          <th className="text-left pb-2">购买税费</th>
                          {params.includeAuction && <th className="text-left pb-2">法拍价</th>}
                          {params.includeLoan && <th className="text-left pb-2">月供</th>}
                          {params.includeLoan && <th className="text-left pb-2">现金回报率</th>}
                          {params.includeAppreciation && params.includeLoan && <th className="text-left pb-2">总回报率</th>}
                          <th className="text-left pb-2">建议</th>
                        </tr>
                      </thead>
                      <tbody>
                        {results.roiTable.map((row) => (
                          <tr
                            key={row.roi}
                            className={`border-b last:border-0 ${
                              row.roi >= 5 && row.roi <= 8 ? "bg-green-50 dark:bg-green-950/30" : ""
                            }`}
                          >
                            <td className="py-3">
                              <Badge variant={row.roi >= 5 ? "default" : "secondary"} className="font-mono text-xs">
                                {row.roi}%
                              </Badge>
                            </td>
                            <td className="py-3 font-semibold">
                              {formatPrice(row.buyPrice)}
                            </td>
                            <td className="py-3 text-sm text-red-500">
                              ≈ {Math.round(row.purchaseTax).toLocaleString()} 元
                            </td>
                            {params.includeAuction && row.auctionPrice && (
                              <td className="py-3 text-sm text-muted-foreground">
                                {formatPrice(row.auctionPrice)}
                              </td>
                            )}
                            {params.includeLoan && (
                              <>
                                <td className="py-3 text-sm">
                                  {row.monthlyPayment ? `${Math.round(row.monthlyPayment).toLocaleString()}元` : "-"}
                                </td>
                                <td className="py-3">
                                  {row.cashOnCashROI !== null && (
                                    <Badge variant={row.cashOnCashROI > 8 ? "default" : "secondary"} className="text-xs">
                                      {row.cashOnCashROI.toFixed(1)}%
                                    </Badge>
                                  )}
                                </td>
                              </>
                            )}
                            {params.includeAppreciation && params.includeLoan && (
                              <td className="py-3">
                                {row.totalROI !== null && (
                                  <Badge variant="default" className="text-xs bg-purple-500">
                                    {row.totalROI.toFixed(1)}%
                                  </Badge>
                                )}
                              </td>
                            )}
                            <td className="py-3 text-sm">
                              <div className="flex items-center gap-2">
                                <span className={`w-2 h-2 rounded-full ${getLevelColor(row.level)}`} />
                                {row.suggestion}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>

              {/* 计算说明 */}
              <div className="text-sm text-muted-foreground bg-muted/30 p-4 rounded-lg">
                <p className="font-medium mb-2">💡 计算说明</p>
                <ul className="space-y-1 list-disc list-inside text-xs">
                  <li>净年收益 = 年租金 - 物业费 - 维修基金 - 中介费 - 空置损失 - 房产税 - 个税</li>
                  <li>合理买入价 = 净年收益 / 目标ROI</li>
                  {params.includeLoan && (
                    <li>现金回报率 = (净年收益 - 年月供) / 首付 × 100%</li>
                  )}
                  {params.includeAppreciation && params.includeLoan && (
                    <li>总回报率 = 现金回报率 + 房价年涨幅（基于买入价计算）</li>
                  )}
                  <li><strong>契税规则：</strong>首套房&lt;90㎡1%、90-144㎡1.5%、&gt;144㎡3%；二套房统一3%</li>
                  <li><strong>增值税规则：</strong>满2年普通住宅免征，否则按5%征收</li>
                  <li><strong>个税规则：</strong>租金收入按(1-扣除比例)后计算，财产转让按20%计算</li>
                </ul>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}