import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export function useNonListedCalculations() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculateRealEstate = useCallback(async () => {
    try {
      const { data, error } = await supabase.functions.invoke("real-estate-calc");
      if (error) throw error;
      return data;
    } catch (err: any) {
      console.error("Real estate calc error:", err);
      return null;
    }
  }, []);

  const calculateMutualFunds = useCallback(async () => {
    try {
      const { data, error } = await supabase.functions.invoke("mutual-fund-calc");
      if (error) throw error;
      return data;
    } catch (err: any) {
      console.error("Mutual fund calc error:", err);
      return null;
    }
  }, []);

  const calculateFixedIncome = useCallback(async () => {
    try {
      const { data, error } = await supabase.functions.invoke("fixed-income-calc");
      if (error) throw error;
      return data;
    } catch (err: any) {
      console.error("Fixed income calc error:", err);
      return null;
    }
  }, []);

  const calculateP2PLending = useCallback(async () => {
    try {
      const { data, error } = await supabase.functions.invoke("p2p-lending-calc");
      if (error) throw error;
      return data;
    } catch (err: any) {
      console.error("P2P lending calc error:", err);
      return null;
    }
  }, []);

  const calculateStartups = useCallback(async () => {
    try {
      const { data, error } = await supabase.functions.invoke("startup-calc");
      if (error) throw error;
      return data;
    } catch (err: any) {
      console.error("Startup calc error:", err);
      return null;
    }
  }, []);

  const calculateAlternatives = useCallback(async () => {
    try {
      const { data, error } = await supabase.functions.invoke("alternative-calc");
      if (error) throw error;
      return data;
    } catch (err: any) {
      console.error("Alternative calc error:", err);
      return null;
    }
  }, []);

  const calculateInsurance = useCallback(async () => {
    try {
      const { data, error } = await supabase.functions.invoke("insurance-calc");
      if (error) throw error;
      return data;
    } catch (err: any) {
      console.error("Insurance calc error:", err);
      return null;
    }
  }, []);

  const calculatePortfolio = useCallback(async () => {
    try {
      const { data, error } = await supabase.functions.invoke("portfolio-calc");
      if (error) throw error;
      return data;
    } catch (err: any) {
      console.error("Portfolio calc error:", err);
      return null;
    }
  }, []);

  const calculateAllNonListed = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [
        realEstate,
        mutualFunds,
        fixedIncome,
        p2p,
        startups,
        alternatives,
        insurance,
        portfolio,
      ] = await Promise.all([
        calculateRealEstate(),
        calculateMutualFunds(),
        calculateFixedIncome(),
        calculateP2PLending(),
        calculateStartups(),
        calculateAlternatives(),
        calculateInsurance(),
        calculatePortfolio(),
      ]);

      return {
        realEstate,
        mutualFunds,
        fixedIncome,
        p2p,
        startups,
        alternatives,
        insurance,
        portfolio,
      };
    } catch (err: any) {
      console.error("Error calculating non-listed assets:", err);
      setError(err.message || "Failed to calculate");
      return null;
    } finally {
      setLoading(false);
    }
  }, [
    calculateRealEstate,
    calculateMutualFunds,
    calculateFixedIncome,
    calculateP2PLending,
    calculateStartups,
    calculateAlternatives,
    calculateInsurance,
    calculatePortfolio,
  ]);

  return {
    loading,
    error,
    calculateRealEstate,
    calculateMutualFunds,
    calculateFixedIncome,
    calculateP2PLending,
    calculateStartups,
    calculateAlternatives,
    calculateInsurance,
    calculatePortfolio,
    calculateAllNonListed,
  };
}
