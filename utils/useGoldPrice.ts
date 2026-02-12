import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export interface GoldPrice {
  price_usd: number;
  change_usd: number;
  change_percent: number;
  fetched_at: string;
}

export interface GoldPriceWithChange extends GoldPrice {
  previous_price?: number;
  actual_change_usd?: number;
  actual_change_percent?: number;
}

export function useGoldPrice(autoRefresh: boolean = true) {
  const [goldPrice, setGoldPrice] = useState<GoldPriceWithChange | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchGoldPrice = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Direct database query - fetch latest 2 records to compare
      const { data, error: fetchError } = await supabase
        .from("gold_prices")
        .select("price_usd, change_usd, change_percent, fetched_at")
        .eq("metal", "gold")
        .order("fetched_at", { ascending: false })
        .limit(2);

      if (fetchError) throw fetchError;

      if (data && data.length > 0) {
        const latest = data[0];
        const previous = data[1];

        // Calculate actual change if we have previous data
        const actual_change_usd = previous ? latest.price_usd - previous.price_usd : 0;
        const actual_change_percent = previous ? (actual_change_usd / previous.price_usd) * 100 : 0;

        const priceWithChange: GoldPriceWithChange = {
          ...latest,
          previous_price: previous?.price_usd,
          actual_change_usd,
          actual_change_percent,
        };

        setGoldPrice(priceWithChange);
      }
    } catch (err: any) {
      console.error("Error fetching gold price:", err);
      setError(err.message || "Failed to fetch gold price");
    } finally {
      setLoading(false);
    }
  }, []);

  const triggerScrape = useCallback(async () => {
    // For now, just refresh the data from database
    // In the future, you could call an Edge Function to scrape new data
    await fetchGoldPrice();
  }, [fetchGoldPrice]);

  useEffect(() => {
    if (autoRefresh) {
      fetchGoldPrice();
    }
  }, [autoRefresh, fetchGoldPrice]);

  return {
    goldPrice,
    loading,
    error,
    fetchGoldPrice,
    triggerScrape,
  };
}
