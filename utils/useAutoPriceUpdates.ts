import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAlertNotifications } from "./useAlertNotifications";
import { useAllAssets } from "./useAllAssets";

interface PriceAlert {
  id: string;
  user_id: string;
  asset_id: string;
  target_price: number;
  current_price: number;
  asset_name: string;
  asset_type: string;
  created_at: string;
  is_above_target: boolean;
  is_active: boolean;
}

interface PriceUpdate {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  timestamp: number;
}

export function useAutoPriceUpdates() {
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [updateInterval, setUpdateInterval] = useState(5); // minutes
  const [priceAlerts, setPriceAlerts] = useState<PriceAlert[]>([]);
  const [realTimePrices, setRealTimePrices] = useState<Record<string, number>>({});
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const { sendPriceAlert } = useAlertNotifications();
  const { assets } = useAllAssets();

  // Fetch user's price alerts
  const fetchPriceAlerts = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("price_alerts")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching price alerts:", error);
        return;
      }

      setPriceAlerts(data || []);
    } catch (error) {
      console.error("Error fetching price alerts:", error);
    }
  }, []);

  // Check for price changes and send alerts
  const checkPriceAlerts = useCallback(async () => {
    if (!assets || assets.length === 0) return;

    const tickerAssets = assets.filter(asset => asset.ticker && asset.ticker.trim() !== "");
    if (tickerAssets.length === 0) return;

    try {
      // Get current prices for all tickers
      const tickers = tickerAssets.map(asset => asset.ticker!.trim());
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) return;

      // Call market data edge function to get batch quotes
      const { data, error } = await supabase.functions.invoke('market-data', {
        body: { action: "batch", symbols: tickers },
        headers: {
          Authorization: `Bearer ${user.session?.access_token}`,
        },
      });

      if (error) {
        console.error("Error fetching batch quotes:", error);
        return;
      }

      const quotes: PriceUpdate[] = data?.quotes || [];
      const newPrices: Record<string, number> = {};

      // Update real-time prices
      quotes.forEach(quote => {
        newPrices[quote.symbol] = quote.price;
        realTimePrices[quote.symbol] = quote.price;
      });

      setRealTimePrices(prev => ({ ...prev, ...newPrices }));

      // Check price alerts
      for (const alert of priceAlerts) {
        const currentPrice = newPrices[alert.asset_ticker];
        const asset = tickerAssets.find(a => a.ticker === alert.asset_ticker);
        
        if (currentPrice && asset) {
          const wasAboveTarget = asset.current_value ? 
            Number(asset.current_value) > alert.target_price : 
            Number(asset.invested_amount) > alert.target_price;
          
          const isNowAboveTarget = currentPrice > alert.target_price;
          
          // Check if alert condition is met
          if (
            alert.is_above_target !== isNowAboveTarget &&
            ((alert.is_above_target && !wasAboveTarget && isNowAboveTarget) || // Crossed above target
            (!alert.is_above_target && wasAboveTarget && !isNowAboveTarget)) // Crossed below target
          ) {
            // Send price alert
            await sendPriceAlert(
              user.id,
              asset.name,
              currentPrice,
              alert.target_price,
              isNowAboveTarget
            );

            // Update alert status
            await supabase
              .from("price_alerts")
              .update({
                is_above_target: isNowAboveTarget,
                current_price: currentPrice,
                triggered_at: new Date().toISOString(),
              })
              .eq("id", alert.id);

            // Update local state
            setPriceAlerts(prev =>
              prev.map(a =>
                a.id === alert.id
                  ? { ...a, is_above_target: isNowAboveTarget, current_price: currentPrice }
                  : a
              )
            );

            // Update asset value in database
            await supabase
              .from("assets")
              .update({
                current_value: currentPrice,
                updated_at: new Date().toISOString(),
              })
              .eq("id", asset.id);
          }
        }
      }

      setLastUpdate(new Date());
    } catch (error) {
      console.error("Error checking price alerts:", error);
    }
  }, [assets, priceAlerts, realTimePrices, sendPriceAlert]);

  // Start/stop monitoring
  const toggleMonitoring = useCallback(() => {
    if (isMonitoring) {
      // Stop monitoring
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      setIsMonitoring(false);
    } else {
      // Start monitoring
      fetchPriceAlerts();
      
      // Initial check
      checkPriceAlerts();
      
      // Set up interval for periodic checks
      intervalRef.current = setInterval(() => {
        checkPriceAlerts();
      }, updateInterval * 60 * 1000); // Convert minutes to milliseconds

      setIsMonitoring(true);
    }
  }, [isMonitoring, updateInterval, checkPriceAlerts, fetchPriceAlerts]);

  // Update interval
  const updateIntervalMinutes = useCallback((minutes: number) => {
    setUpdateInterval(minutes);
    
    // Restart monitoring with new interval if currently active
    if (isMonitoring) {
      toggleMonitoring();
      setTimeout(() => toggleMonitoring(), 1000);
    }
  }, [isMonitoring, toggleMonitoring]);

  // Create price alert
  const createPriceAlert = useCallback(async (
    assetId: string,
    targetPrice: number,
    isAboveTarget: boolean = true
  ) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const asset = assets.find(a => a.id === assetId);
      if (!asset) throw new Error("Asset not found");

      const { data, error } = await supabase
        .from("price_alerts")
        .insert({
          user_id: user.id,
          asset_id: assetId,
          target_price: targetPrice,
          current_price: Number(asset.current_value || asset.invested_amount || 0),
          asset_name: asset.name,
          asset_ticker: asset.ticker,
          is_above_target: isAboveTarget,
          is_active: true,
          created_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) throw error;

      // Add to local state
      setPriceAlerts(prev => [...prev, data]);

      return data;
    } catch (error) {
      console.error("Error creating price alert:", error);
      throw error;
    }
  }, [assets]);

  // Delete price alert
  const deletePriceAlert = useCallback(async (alertId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase
        .from("price_alerts")
        .delete()
        .eq("id", alertId)
        .eq("user_id", user.id);

      if (error) throw error;

      // Remove from local state
      setPriceAlerts(prev => prev.filter(a => a.id !== alertId));
    } catch (error) {
      console.error("Error deleting price alert:", error);
      throw error;
    }
  }, []);

  // Toggle alert active status
  const togglePriceAlert = useCallback(async (alertId: string) => {
    try {
      const alert = priceAlerts.find(a => a.id === alertId);
      if (!alert) return;

      const { error } = await supabase
        .from("price_alerts")
        .update({ is_active: !alert.is_active })
        .eq("id", alertId);

      if (error) throw error;

      // Update local state
      setPriceAlerts(prev =>
        prev.map(a =>
          a.id === alertId
            ? { ...a, is_active: !a.is_active }
            : a
        )
      );
    } catch (error) {
      console.error("Error toggling price alert:", error);
      throw error;
    }
  }, [priceAlerts]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  return {
    isMonitoring,
    lastUpdate,
    updateInterval,
    updateIntervalMinutes,
    priceAlerts,
    realTimePrices,
    toggleMonitoring,
    createPriceAlert,
    deletePriceAlert,
    togglePriceAlert,
    checkPriceAlerts,
  };
}
