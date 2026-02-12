import { useState, useEffect, useRef } from "react";
import { AppState, AppStateStatus } from "react-native";
import { supabase } from "@/lib/supabase";
import { useAutoPriceUpdates } from "./useAutoPriceUpdates";
import { useAlertNotifications } from "./useAlertNotifications";

interface BackgroundTaskConfig {
  priceUpdateInterval: number; // minutes
  digestSchedule: string; // cron expression
  enableBackgroundSync: boolean;
}

export function useBackgroundTasks() {
  const [isBackgroundEnabled, setIsBackgroundEnabled] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [config, setConfig] = useState<BackgroundTaskConfig>({
    priceUpdateInterval: 5,
    digestSchedule: "0 9 * * *", // Daily at 9 AM
    enableBackgroundSync: true,
  });
  
  const appStateRef = useRef(AppState.currentState);
  const { toggleMonitoring, checkPriceAlerts } = useAutoPriceUpdates();
  const { sendAlertNotification } = useAlertNotifications();

  useEffect(() => {
    const subscription = AppState.addEventListener("change", handleAppStateChange);
    
    // Load saved config
    loadBackgroundConfig();
    
    return () => subscription?.remove();
  }, []);

  const handleAppStateChange = (nextAppState: AppStateStatus) => {
    if (appStateRef.current.match(/inactive|background/) && nextAppState === "active") {
      // App came to foreground
      if (config.enableBackgroundSync) {
        performBackgroundSync();
      }
    }
    appStateRef.current = nextAppState;
  };

  const loadBackgroundConfig = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: settings } = await supabase
        .from("user_settings")
        .select("background_settings")
        .eq("user_id", user.id)
        .single();

      if (settings?.background_settings) {
        setConfig(settings.background_settings);
        setIsBackgroundEnabled(settings.background_settings.enableBackgroundSync);
      }
    } catch (error) {
      console.error("Error loading background config:", error);
    }
  };

  const saveBackgroundConfig = async (newConfig: BackgroundTaskConfig) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from("user_settings")
        .upsert({
          user_id: user.id,
          background_settings: newConfig,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);

      if (error) throw error;

      setConfig(newConfig);
      setIsBackgroundEnabled(newConfig.enableBackgroundSync);
    } catch (error) {
      console.error("Error saving background config:", error);
      throw error;
    }
  };

  const performBackgroundSync = async () => {
    try {
      console.log("Performing background sync...");
      
      // 1. Update prices and check alerts
      await checkPriceAlerts();
      
      // 2. Generate portfolio digest if scheduled
      const shouldGenerateDigest = await checkDigestSchedule();
      if (shouldGenerateDigest) {
        await generatePortfolioDigest();
      }
      
      // 3. Check for critical alerts
      await checkCriticalAlerts();
      
      setLastSync(new Date());
      console.log("Background sync completed");
    } catch (error) {
      console.error("Error in background sync:", error);
    }
  };

  const checkDigestSchedule = async (): Promise<boolean> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      // Check if digest was already generated today
      const today = new Date().toDateString();
      const { data: lastDigest } = await supabase
        .from("alert_history")
        .select("created_at")
        .eq("user_id", user.id)
        .eq("alert_type", "portfolio_digest")
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (lastDigest) {
        const lastDigestDate = new Date(lastDigest.created_at).toDateString();
        return lastDigestDate !== today;
      }

      return true; // No digest exists, generate one
    } catch (error) {
      console.error("Error checking digest schedule:", error);
      return false;
    }
  };

  const generatePortfolioDigest = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Generate digest
      const { data, error } = await supabase.functions.invoke('portfolio-digest', {
        body: { userId: user.id, forceGenerate: true }
      });

      if (error) throw error;

      // Send notification about digest
      await sendAlertNotification(
        user.id,
        "portfolio_digest",
        "📊 Your Portfolio Digest is Ready",
        "Your daily portfolio summary has been generated with insights and recommendations.",
        data
      );

      console.log("Portfolio digest generated and notification sent");
    } catch (error) {
      console.error("Error generating portfolio digest:", error);
    }
  };

  const checkCriticalAlerts = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Check for high-risk alerts
      const { data: riskAlerts } = await supabase
        .from("risk_alerts")
        .select("*")
        .eq("user_id", user.id)
        .eq("severity", "high")
        .eq("active", true);

      if (riskAlerts && riskAlerts.length > 0) {
        for (const alert of riskAlerts) {
          await sendAlertNotification(
            user.id,
            "risk_alerts",
            `🚨 ${alert.title}`,
            alert.message,
            alert
          );
        }
      }

      // Check for urgent reminders
      const { data: urgentReminders } = await supabase
        .from("alerts")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .lte("due_date", new Date().toISOString())
        .in("alert_type", ["maturity_reminder", "payment_reminder"]);

      if (urgentReminders && urgentReminders.length > 0) {
        for (const reminder of urgentReminders) {
          await sendAlertNotification(
            user.id,
            "reminders",
            `⏰ ${reminder.title}`,
            reminder.message,
            reminder
          );
        }
      }
    } catch (error) {
      console.error("Error checking critical alerts:", error);
    }
  };

  const enableBackgroundSync = async () => {
    const newConfig = { ...config, enableBackgroundSync: true };
    await saveBackgroundConfig(newConfig);
    
    // Start monitoring if not already active
    if (!isBackgroundEnabled) {
      toggleMonitoring();
    }
  };

  const disableBackgroundSync = async () => {
    const newConfig = { ...config, enableBackgroundSync: false };
    await saveBackgroundConfig(newConfig);
    
    // Stop monitoring
    if (isBackgroundEnabled) {
      toggleMonitoring();
    }
  };

  const updateSyncInterval = async (minutes: number) => {
    const newConfig = { ...config, priceUpdateInterval: minutes };
    await saveBackgroundConfig(newConfig);
  };

  const forceSyncNow = async () => {
    await performBackgroundSync();
  };

  return {
    isBackgroundEnabled,
    lastSync,
    config,
    enableBackgroundSync,
    disableBackgroundSync,
    updateSyncInterval,
    forceSyncNow,
    performBackgroundSync,
  };
}
