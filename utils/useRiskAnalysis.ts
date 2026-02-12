import { useState } from "react";
import { supabase } from "@/lib/supabase";

export interface RiskAnalysisResult {
  assetClassRisk: {
    breakdown: Record<string, number>;
    insights: string;
  };
  volatilityRisk: {
    score: number;
    estimatedSwing: number;
    level: "High" | "Medium" | "Low";
  };
  liquidityRisk: {
    score: number;
    illiquidPercent: number;
    warning: string | null;
  };
  concentrationRisk: {
    hasRisk: boolean;
    topAsset: string | null;
    topAssetPercent: number;
  };
  countryExposure: Record<string, number>;
  sectorExposure: Record<string, number>;
  instrumentExposure: Record<string, number>;
  diversificationScore: number;
  overallRiskScore: number;
  suggestions: string[];
  // Advanced metrics
  beta?: {
    value: number;
    insights: string;
  };
  sharpeRatio?: {
    value: number;
    expectedReturn: number;
    insights: string;
  };
  maxDrawdown?: {
    value: number;
    insights: string;
  };
  correlation?: {
    avgCorrelation: number;
    matrix: Record<string, Record<string, number>>;
    insights: string;
  };
  stressTests?: Array<{
    name: string;
    description: string;
    impact: number;
    impactAmount: number;
  }>;
  countryInsights?: string;
  sectorInsights?: string;
}

export default function useRiskAnalysis() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const analyzeRisk = async (): Promise<RiskAnalysisResult | null> => {
    setLoading(true);
    setError(null);

    try {
      const { data, error: funcError } = await supabase.functions.invoke(
        "risk-analysis",
        {
          body: {},
        }
      );

      if (funcError) throw funcError;
      return data as RiskAnalysisResult;
    } catch (err: any) {
      console.error("Risk analysis error:", err);
      setError(err.message || "Failed to analyze risk");
      return null;
    } finally {
      setLoading(false);
    }
  };

  return {
    analyzeRisk,
    loading,
    error,
  };
}
