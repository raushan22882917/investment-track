import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/lib/supabase";

export interface MetalsData {
  gold: number;
  silver: number;
  platinum: number;
  palladium?: number;
  timestamp: string;
}

export interface MetalsPricesResponse {
  success: boolean;
  data?: MetalsData;
  currency: string;
  unit: string;
  error?: string;
}

const METALS_REFRESH_INTERVAL = 30 * 60 * 1000; // 30 minutes

export function useMetalsPrices(autoRefresh: boolean = true) {
  const [metalsData, setMetalsData] = useState<MetalsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  const fetchMetalsPrices = useCallback(async (currency: string = "USD", unit: string = "toz") => {
    setLoading(true);
    setError(null);

    try {
      // Fetch latest prices for all metals from the gold_prices table
      const { data: metalsPriceData, error: metalsError } = await supabase
        .from("gold_prices")
        .select("metal, price_usd, change_usd, change_percent, fetched_at")
        .in("metal", ["gold", "silver", "platinum"])
        .order("fetched_at", { ascending: false });

      if (metalsError) throw metalsError;

      if (!metalsPriceData || metalsPriceData.length === 0) {
        throw new Error("No metals price data available");
      }

      // Group by metal and get the latest price for each
      const latestPrices: Record<string, any> = {};
      metalsPriceData.forEach((record) => {
        if (!latestPrices[record.metal] || new Date(record.fetched_at) > new Date(latestPrices[record.metal].fetched_at)) {
          latestPrices[record.metal] = record;
        }
      });

      const realMetalsData: MetalsData = {
        gold: latestPrices.gold?.price_usd || 0,
        silver: latestPrices.silver?.price_usd || 0,
        platinum: latestPrices.platinum?.price_usd || 0,
        timestamp: latestPrices.gold?.fetched_at || new Date().toISOString(),
      };

      setMetalsData(realMetalsData);
      setLastUpdate(new Date(realMetalsData.timestamp));
      return realMetalsData;
      
    } catch (err: any) {
      console.error("Error fetching metals prices:", err);
      setError(err.message || "Failed to fetch metals prices");
      setMetalsData(null);
      setLastUpdate(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-refresh setup
  useEffect(() => {
    if (!autoRefresh) return;

    // Initial fetch
    fetchMetalsPrices();

    // Set up interval
    const intervalId = setInterval(() => {
      fetchMetalsPrices();
    }, METALS_REFRESH_INTERVAL);

    return () => clearInterval(intervalId);
  }, [autoRefresh, fetchMetalsPrices]);

  return {
    metalsData,
    loading,
    error,
    lastUpdate,
    fetchMetalsPrices,
    refetch: fetchMetalsPrices,
  };
}
