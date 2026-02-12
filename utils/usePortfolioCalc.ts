import { useState } from "react";
import { supabase } from "@/lib/supabase";

export interface PortfolioCalcResult {
  netWorth: number;
  totalInvested: number;
  totalValue: number;
  totalReturn: number;
  totalReturnPct: number;
  totalAssets: number;
  assetAllocation: Record<string, number>;
  liquidityScore: number;
  riskScore: number;
  countryExposure: Record<string, number>;
  sectorExposure: Record<string, number>;
  categories: Record<string, {
    count: number;
    invested: number;
    value: number;
  }>;
}

export default function usePortfolioCalc() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculatePortfolio = async (): Promise<PortfolioCalcResult | null> => {
    setLoading(true);
    setError(null);

    try {
      const { data, error: funcError } = await supabase.functions.invoke(
        "portfolio-calc",
        {
          body: {},
        }
      );

      if (funcError) throw funcError;
      return data as PortfolioCalcResult;
    } catch (err: any) {
      console.error("Portfolio calculation error:", err);
      setError(err.message || "Failed to calculate portfolio");
      return null;
    } finally {
      setLoading(false);
    }
  };

  return {
    calculatePortfolio,
    loading,
    error,
  };
}
