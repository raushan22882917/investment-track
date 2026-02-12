import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useMarketData } from "./useMarketData";
import { useMetalsPrices } from "./useMetalsPrices";
import { useGoldPrice } from "./useGoldPrice";
import { useNonListedCalculations } from "./useNonListedCalculations";

export interface Asset {
  id: string;
  name: string;
  type: string;
  ticker?: string | null;
  quantity: number;
  invested_amount: number;
  current_value: number | null;
  purchase_date?: string | null;
  sector?: string | null;
  country?: string | null;
  source: "listed" | "non-listed";
  table_name?: string;
}

export function useAllAssets(userId: string | undefined) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [calculations, setCalculations] = useState<any>(null);

  const { updateAllPrices } = useMarketData();
  const { metalsData, refetch: refetchMetals } = useMetalsPrices(true);
  const { goldPrice, triggerScrape } = useGoldPrice(true);
  const { calculateAllNonListed } = useNonListedCalculations();

  // Fetch listed assets
  const fetchListedAssets = useCallback(async () => {
    if (!userId) return [];

    const { data, error } = await supabase
      .from("assets")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching listed assets:", error);
      return [];
    }

    return (data || []).map((asset) => ({
      ...asset,
      source: "listed" as const,
      table_name: "assets",
    }));
  }, [userId]);

  // Fetch non-listed assets from all tables
  const fetchNonListedAssets = useCallback(async () => {
    if (!userId) return [];

    const allAssets: Asset[] = [];

    try {
      // Real Estate
      const { data: realEstate } = await supabase
        .from("real_estate_assets")
        .select("*")
        .eq("user_id", userId);

      if (realEstate) {
        allAssets.push(
          ...realEstate.map((item) => ({
            id: item.id,
            name: item.property_name,
            type: "real_estate",
            quantity: item.ownership_percent || 100,
            invested_amount: item.purchase_price,
            current_value: item.current_estimated_value,
            purchase_date: item.purchase_date,
            sector: item.city,
            country: item.country,
            source: "non-listed" as const,
            table_name: "real_estate_assets",
          }))
        );
      }

      // Mutual Funds
      const { data: mutualFunds } = await supabase
        .from("mutual_fund_assets")
        .select("*")
        .eq("user_id", userId);

      if (mutualFunds) {
        allAssets.push(
          ...mutualFunds.map((item) => ({
            id: item.id,
            name: item.fund_name,
            type: "mutual_funds",
            quantity: item.units_held,
            invested_amount: item.invested_amount,
            current_value: item.latest_nav * item.units_held,
            purchase_date: item.purchase_date,
            source: "non-listed" as const,
            table_name: "mutual_fund_assets",
          }))
        );
      }

      // Fixed Income
      const { data: fixedIncome } = await supabase
        .from("fixed_income_details")
        .select("*")
        .eq("user_id", userId);

      if (fixedIncome) {
        allAssets.push(
          ...fixedIncome.map((item) => ({
            id: item.id,
            name: item.instrument_name,
            type: "fixed_income",
            quantity: 1,
            invested_amount: item.principal_amount,
            current_value: item.principal_amount, // Can calculate with interest
            purchase_date: item.start_date,
            source: "non-listed" as const,
            table_name: "fixed_income_details",
          }))
        );
      }

      // P2P Lending
      const { data: p2p } = await supabase
        .from("p2p_lending_assets")
        .select("*")
        .eq("user_id", userId);

      if (p2p) {
        allAssets.push(
          ...p2p.map((item) => ({
            id: item.id,
            name: item.platform_name,
            type: "p2p_lending",
            quantity: 1,
            invested_amount: item.principal,
            current_value: item.principal,
            purchase_date: item.start_date,
            source: "non-listed" as const,
            table_name: "p2p_lending_assets",
          }))
        );
      }

      // Startup Investments
      const { data: startups } = await supabase
        .from("startup_investments")
        .select("*")
        .eq("user_id", userId);

      if (startups) {
        allAssets.push(
          ...startups.map((item) => ({
            id: item.id,
            name: item.startup_name,
            type: "startup_investment",
            quantity: item.equity_percent || 0,
            invested_amount: item.invested_amount,
            current_value: item.current_valuation,
            purchase_date: item.investment_date,
            source: "non-listed" as const,
            table_name: "startup_investments",
          }))
        );
      }

      // Alternative Investments
      const { data: alternatives } = await supabase
        .from("alternative_investments")
        .select("*")
        .eq("user_id", userId);

      if (alternatives) {
        allAssets.push(
          ...alternatives.map((item) => ({
            id: item.id,
            name: item.asset_name,
            type: "alternative_investment",
            quantity: 1,
            invested_amount: item.purchase_price,
            current_value: item.estimated_current_value,
            purchase_date: item.purchase_date,
            source: "non-listed" as const,
            table_name: "alternative_investments",
          }))
        );
      }

      // Insurance
      const { data: insurance } = await supabase
        .from("insurance_assets")
        .select("*")
        .eq("user_id", userId);

      if (insurance) {
        allAssets.push(
          ...insurance.map((item) => ({
            id: item.id,
            name: item.policy_name,
            type: "insurance",
            quantity: 1,
            invested_amount: item.premium_amount,
            current_value: item.sum_assured,
            purchase_date: item.start_date,
            source: "non-listed" as const,
            table_name: "insurance_assets",
          }))
        );
      }
    } catch (err) {
      console.error("Error fetching non-listed assets:", err);
    }

    return allAssets;
  }, [userId]);

  // Fetch all assets
  const fetchAllAssets = useCallback(async () => {
    if (!userId) return;

    setLoading(true);
    setError(null);

    try {
      const [listed, nonListed] = await Promise.all([
        fetchListedAssets(),
        fetchNonListedAssets(),
      ]);

      setAssets([...listed, ...nonListed]);
    } catch (err: any) {
      console.error("Error fetching all assets:", err);
      setError(err.message || "Failed to fetch assets");
    } finally {
      setLoading(false);
    }
  }, [userId, fetchListedAssets, fetchNonListedAssets]);

  // Update prices for listed assets and calculate non-listed
  const updateListedPrices = useCallback(async () => {
    if (!userId) return;

    try {
      // Update stock/crypto/forex prices
      await updateAllPrices();

      // Update metals prices
      await refetchMetals();

      // Trigger gold scrape for latest price
      await triggerScrape();

      // Calculate all non-listed assets
      const calcs = await calculateAllNonListed();
      setCalculations(calcs);

      // Refresh assets
      await fetchAllAssets();
    } catch (err) {
      console.error("Error updating listed prices:", err);
    }
  }, [userId, updateAllPrices, refetchMetals, triggerScrape, calculateAllNonListed, fetchAllAssets]);

  // Update metals prices in assets
  useEffect(() => {
    if (goldPrice && userId) {
      const updateMetals = async () => {
        // Only update gold assets since we only have real gold data
        const { data: goldAssets } = await supabase
          .from("assets")
          .select("id, type, quantity")
          .eq("user_id", userId)
          .eq("type", "gold");

        if (goldAssets) {
          for (const asset of goldAssets) {
            const pricePerOz = goldPrice.price_usd;
            if (pricePerOz && pricePerOz > 0) {
              const currentValue = pricePerOz * Number(asset.quantity);

              await supabase
                .from("assets")
                .update({
                  current_value: currentValue,
                  updated_at: new Date().toISOString(),
                })
                .eq("id", asset.id);
            }
          }

          await fetchAllAssets();
        }
      };

      updateMetals();
    }
  }, [goldPrice, userId, fetchAllAssets]);

  // Initial fetch
  useEffect(() => {
    fetchAllAssets();
  }, [fetchAllAssets]);

  return {
    assets,
    loading,
    error,
    calculations,
    refetch: fetchAllAssets,
    updateListedPrices,
  };
}
