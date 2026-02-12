import { useCallback, useState, useEffect } from "react";
import { Platform } from "react-native";
import Purchases, { 
  LOG_LEVEL, 
  PRODUCT_CATEGORY, 
  PurchasesOfferings, 
  PurchasesPackage 
} from "react-native-purchases";
import { create } from "zustand";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

interface InAppPurchaseStore {
  isReady: boolean;
  offerings: PurchasesOfferings | null;
  isSubscribed: boolean;
  setIsSubscribed: (isSubscribed: boolean) => void;
  setOfferings: (offerings: PurchasesOfferings | null) => void;
  setIsReady: (isReady: boolean) => void;
}

const useInAppPurchaseStore = create<InAppPurchaseStore>((set) => ({
  isReady: false,
  offerings: null,
  isSubscribed: false,
  setIsSubscribed: (isSubscribed: boolean) => set({ isSubscribed }),
  setOfferings: (offerings: PurchasesOfferings | null) => set({ offerings }),
  setIsReady: (isReady: boolean) => set({ isReady }),
}));

export default function useInAppPurchase() {
  const { user } = useAuth();
  const {
    isReady,
    offerings,
    setOfferings,
    isSubscribed,
    setIsSubscribed,
    setIsReady,
  } = useInAppPurchaseStore();
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveSubscriptionToSupabase = useCallback(async (customerInfo: any) => {
    try {
      if (!user?.id) {
        console.error("[Subscription] No user ID available");
        return;
      }

      const proEntitlement = customerInfo.entitlements.active["pro"] || 
                          customerInfo.entitlements.active["asset-tracker Pro"];
      
      if (!proEntitlement) {
        console.log("[Subscription] No active pro entitlement found");
        return;
      }

      // Extract subscription details
      const subscriptionData = {
        user_id: user.id,
        status: proEntitlement.isActive ? 'active' : 'basic',
        product_id: proEntitlement.productIdentifier || null,
        entitlement_id: 'pro',
        expiration_date: proEntitlement.expirationDate || null,
        original_purchase_date: proEntitlement.originalPurchaseDate || null,
        store: proEntitlement.store || Platform.OS,
        is_trial: proEntitlement.isSandbox || false,
        will_renew: proEntitlement.willRenew || true,
        latest_purchase_info: {
          identifier: proEntitlement.identifier,
          isActive: proEntitlement.isActive,
          isSandbox: proEntitlement.isSandbox,
          periodType: proEntitlement.periodType,
          productPlanIdentifier: proEntitlement.productPlanIdentifier,
          unsubscribeDetectedAt: proEntitlement.unsubscribeDetectedAt,
          billingIssueDetectedAt: proEntitlement.billingIssueDetectedAt,
        },
        updated_at: new Date().toISOString(),
      };

      // Upsert subscription data
      const { error } = await supabase
        .from('subscriptions')
        .upsert(subscriptionData, {
          onConflict: 'user_id',
        });

      if (error) {
        console.error("[Subscription] Error saving to Supabase:", error);
      } else {
        console.log("[Subscription] Successfully saved to Supabase");
      }
    } catch (error) {
      console.error("[Subscription] Error in saveSubscriptionToSupabase:", error);
    }
  }, [user]);

  const fetchSubscriptionStatus = useCallback(async (forceRefresh: boolean = false) => {
    try {
      if (!user?.id) {
        console.log("[Subscription] No user ID, setting to not subscribed");
        setIsSubscribed(false);
        return false;
      }

      console.log("[Subscription] Fetching subscription status for user:", user.id);

      // First, try to check RevenueCat
      try {
        const customerInfo = await Purchases.getCustomerInfo();
        const hasAccess = customerInfo.entitlements.active["pro"] !== undefined || 
                         customerInfo.entitlements.active["asset-tracker Pro"] !== undefined;
        
        console.log("[RevenueCat] Subscription check:", {
          hasProEntitlement: hasAccess,
          activeEntitlements: Object.keys(customerInfo.entitlements.active),
          allEntitlements: Object.keys(customerInfo.entitlements.all),
        });
        
        if (hasAccess) {
          console.log("[Subscription] ✓ Active subscription found in RevenueCat");
          setIsSubscribed(true);
          
          // Also update Supabase with latest info
          await saveSubscriptionToSupabase(customerInfo);
          return true;
        } else {
          console.log("[Subscription] No active entitlement in RevenueCat, checking Supabase...");
        }
      } catch (revenueCatError) {
        console.log("[RevenueCat] Could not fetch from RevenueCat:", revenueCatError);
        console.log("[RevenueCat] Checking Supabase fallback...");
      }

      // Fallback: Check Supabase subscriptions table
      console.log("[Subscription] Querying Supabase for user:", user.id);
      
      const { data: subscription, error } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // No subscription found
          console.log("[Subscription] ✗ No subscription found in Supabase");
          setIsSubscribed(false);
          return false;
        }
        console.error("[Subscription] Error checking Supabase:", error);
        setIsSubscribed(false);
        return false;
      }

      console.log("[Subscription] Supabase subscription data:", {
        status: subscription?.status,
        entitlement_id: subscription?.entitlement_id,
        expiration_date: subscription?.expiration_date,
        product_id: subscription?.product_id,
      });

      // Check if subscription is active and not expired
      const isActive = subscription?.status === 'active';
      const hasExpiration = subscription?.expiration_date != null;
      const notExpired = !hasExpiration || new Date(subscription.expiration_date) > new Date();
      
      const hasAccess = isActive && notExpired;
      
      console.log("[Subscription] Access check:", {
        isActive,
        hasExpiration,
        notExpired,
        finalAccess: hasAccess,
      });
      
      setIsSubscribed(hasAccess);
      
      if (hasAccess) {
        console.log("[Subscription] ✓ Active subscription found in Supabase");
      } else {
        console.log("[Subscription] ✗ No active subscription (inactive or expired)");
      }
      
      return hasAccess;
    } catch (error) {
      console.error("[Subscription] Error fetching subscription:", error);
      setIsSubscribed(false);
      return false;
    }
  }, [user, setIsSubscribed, saveSubscriptionToSupabase]);

  // Helper function to manually grant subscription for testing
  const grantTestSubscription = useCallback(async (durationDays: number = 30) => {
    try {
      if (!user?.id) {
        console.error("[Subscription] No user ID available");
        return false;
      }

      const expirationDate = new Date();
      expirationDate.setDate(expirationDate.getDate() + durationDays);

      const subscriptionData = {
        user_id: user.id,
        status: 'active',
        product_id: 'test_subscription',
        entitlement_id: 'pro',
        expiration_date: expirationDate.toISOString(),
        original_purchase_date: new Date().toISOString(),
        store: 'test',
        is_trial: true,
        will_renew: false,
        latest_purchase_info: {
          test_mode: true,
          granted_at: new Date().toISOString(),
          duration_days: durationDays,
        },
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('subscriptions')
        .upsert(subscriptionData, {
          onConflict: 'user_id',
        });

      if (error) {
        console.error("[Subscription] Error granting test subscription:", error);
        return false;
      }

      console.log(`[Subscription] Test subscription granted for ${durationDays} days`);
      await fetchSubscriptionStatus();
      return true;
    } catch (error) {
      console.error("[Subscription] Error in grantTestSubscription:", error);
      return false;
    }
  }, [user, fetchSubscriptionStatus]);

  const initiateInAppPurchase = useCallback(async () => {
    try {
      // Only initialize if not already ready
      if (isReady) {
        console.log("[RevenueCat] Already initialized, skipping");
        return;
      }

      Purchases.setLogLevel(LOG_LEVEL.INFO);

      // TEMPORARY: Using test API key for all platforms during development
      // TODO: Uncomment platform-specific logic when ready for production
      const apiKey = process.env.EXPO_PUBLIC_REVENUE_CAT_TEST_STORE_API_KEY;
      
      /* PRODUCTION CODE - Uncomment when ready to test on real devices:
      // Select the correct API key based on platform
      let apiKey: string | undefined;
      
      if (Platform.OS === 'ios') {
        apiKey = process.env.EXPO_PUBLIC_REVENUE_CAT_APP_STORE_API_KEY;
      } else if (Platform.OS === 'android') {
        apiKey = process.env.EXPO_PUBLIC_REVENUE_CAT_PLAY_STORE_API_KEY;
      } else {
        // For web or other platforms, use test key
        apiKey = process.env.EXPO_PUBLIC_REVENUE_CAT_TEST_STORE_API_KEY;
      }
      */

      if (!apiKey) {
        console.warn(`[RevenueCat] API key not found - subscription features disabled`);
        setIsReady(true);
        return;
      }

      console.log(`[RevenueCat] Configuring with TEST API key for platform: ${Platform.OS}`);

      // Configure RevenueCat
      Purchases.configure({
        apiKey: apiKey,
      });

      console.log("[RevenueCat] Configured successfully");
      
      // Log in the user if available
      if (user?.id) {
        try {
          await Purchases.logIn(user.id);
          console.log("[RevenueCat] User logged in:", user.id);
        } catch (loginError) {
          console.error("[RevenueCat] Error logging in user:", loginError);
        }
      }

      // Fetch offerings and subscription status
      try {
        const offerings = await Purchases.getOfferings();
        console.log("[RevenueCat] Offerings fetched:", offerings?.current?.identifier || "none");
        setOfferings(offerings);
        
        if (!offerings?.current) {
          console.warn("[RevenueCat] No current offering found. Please configure offerings in RevenueCat dashboard.");
          console.warn("[RevenueCat] Steps to fix:");
          console.warn("1. Go to https://app.revenuecat.com/offerings");
          console.warn("2. Create an offering");
          console.warn("3. Add products to the offering");
          console.warn("4. Set it as 'Current Offering'");
        }
      } catch (offerError: any) {
        console.error("[RevenueCat] Error fetching offerings:", offerError);
        
        // Handle specific error cases
        if (offerError?.message?.includes("Object Not Found") || 
            offerError?.message?.includes("UnknownBackendError")) {
          console.warn("[RevenueCat] Offerings not configured in dashboard.");
          console.warn("[RevenueCat] This is expected for new projects.");
          console.warn("[RevenueCat] The app will work, but purchases won't be available until offerings are configured.");
        }
        
        // Set empty offerings to prevent crashes
        setOfferings(null);
      }

      // Check subscription status
      try {
        await fetchSubscriptionStatus();
      } catch (statusError) {
        console.error("[RevenueCat] Error fetching subscription status:", statusError);
      }
    } catch (error) {
      console.warn("[RevenueCat] Failed to initialize:", error);
    } finally {
      setIsReady(true);
    }
  }, [isReady, user, setIsReady, setOfferings, fetchSubscriptionStatus]);

  useEffect(() => {
    if (user?.id && !isReady) {
      initiateInAppPurchase();
    }
  }, [user, isReady, initiateInAppPurchase]);

  // Periodically check subscription status (every 30 seconds when app is active)
  useEffect(() => {
    if (!user?.id || !isReady) return;

    // Initial check
    fetchSubscriptionStatus();

    // Set up interval to check every 30 seconds
    const interval = setInterval(() => {
      console.log("[Subscription] Periodic status check...");
      fetchSubscriptionStatus();
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [user, isReady, fetchSubscriptionStatus]);

  const getAvailableSubscriptions = useCallback(() => {
    const offering = offerings?.current;
    if (!offering) {
      console.warn("[RevenueCat] No offering found. Check RevenueCat dashboard configuration.");
      return [];
    }
    return offering.availablePackages.filter(
      (pkg: PurchasesPackage) => 
        pkg.product.productCategory === PRODUCT_CATEGORY.SUBSCRIPTION,
    );
  }, [offerings]);

  const startSubscription = useCallback(
    async ({ subscription }: { subscription: PurchasesPackage }) => {
      try {
        setIsPurchasing(true);
        setError(null);
        
        if (!user?.id) {
          throw new Error("User not authenticated");
        }
        
        // Set user attributes and log in
        await Purchases.setAttributes({ userId: user.id });
        await Purchases.logIn(user.id);
        
        // Execute purchase
        const { customerInfo } = await Purchases.purchasePackage(subscription);
        
        console.log("[RevenueCat] Purchase successful, customer info:", {
          activeEntitlements: Object.keys(customerInfo.entitlements.active),
          hasProAccess: customerInfo.entitlements.active["pro"] !== undefined || 
                       customerInfo.entitlements.active["asset-tracker Pro"] !== undefined,
        });
        
        // Check if pro entitlement is active
        const hasProAccess = customerInfo.entitlements.active["pro"] !== undefined || 
                           customerInfo.entitlements.active["asset-tracker Pro"] !== undefined;
        
        if (hasProAccess) {
          // Immediately set subscription status
          setIsSubscribed(true);
          console.log("[Subscription] Pro access granted immediately");
        }
        
        // Save subscription data to Supabase
        await saveSubscriptionToSupabase(customerInfo);
        
        // Refresh subscription status from both sources
        await fetchSubscriptionStatus();
        
        return true;
      } catch (error: any) {
        console.error("Failed to start subscription:", error);
        
        // Handle specific error cases
        if (error?.code === 'PurchaseNotAllowedError' || 
            error?.message?.includes('Billing is not available')) {
          const errorMsg = "Billing unavailable. Please test on a real device with Google Play Store or App Store access.";
          setError(errorMsg);
          console.warn(
            "[RevenueCat] Billing unavailable. This is expected on:\n" +
            "- Emulators without Google Play Services\n" +
            "- Devices without Google Play Store\n" +
            "- iOS Simulator\n" +
            "Test on a real device with store access for in-app purchases."
          );
        } else if (error?.code === 'PurchaseCancelledError') {
          setError("Purchase was cancelled");
        } else {
          setError(error?.message || "Failed to complete purchase");
        }
        
        return false;
      } finally {
        setIsPurchasing(false);
      }
    },
    [user, setIsPurchasing, fetchSubscriptionStatus, saveSubscriptionToSupabase],
  );

  const restorePurchases = useCallback(async () => {
    try {
      setIsPurchasing(true);
      setError(null);
      
      if (!user?.id) {
        throw new Error("User not authenticated");
      }
      
      // Log in and restore purchases
      await Purchases.logIn(user.id);
      const customerInfo = await Purchases.restorePurchases();
      
      console.log("[RevenueCat] Restore purchases result:", {
        activeEntitlements: Object.keys(customerInfo.entitlements.active),
        hasProAccess: customerInfo.entitlements.active["pro"] !== undefined || 
                     customerInfo.entitlements.active["asset-tracker Pro"] !== undefined,
      });
      
      // Check if pro entitlement is active
      const hasProAccess = customerInfo.entitlements.active["pro"] !== undefined || 
                         customerInfo.entitlements.active["asset-tracker Pro"] !== undefined;
      
      if (hasProAccess) {
        // Immediately set subscription status
        setIsSubscribed(true);
        console.log("[Subscription] Pro access restored successfully");
      }
      
      // Save subscription data to Supabase
      await saveSubscriptionToSupabase(customerInfo);
      
      // Refresh subscription status
      const finalStatus = await fetchSubscriptionStatus();
      
      if (!finalStatus) {
        setError("No active subscriptions found to restore");
      }
      
      return finalStatus;
    } catch (error: any) {
      console.error("[Subscription] Failed to restore purchases:", error);
      setError(error?.message || "Failed to restore purchases");
      return false;
    } finally {
      setIsPurchasing(false);
    }
  }, [user, setIsPurchasing, setError, setIsSubscribed, fetchSubscriptionStatus, saveSubscriptionToSupabase]);

  return {
    isReady,
    initiateInAppPurchase,
    getAvailableSubscriptions,
    startSubscription,
    restorePurchases,
    isSubscribed,
    isPurchasing,
    error,
    clearError: () => setError(null),
    grantTestSubscription, // For testing without billing
    refreshSubscriptionStatus: () => fetchSubscriptionStatus(true), // Force refresh
    // Aliases for compatibility
    isPremium: isSubscribed,
    loading: isPurchasing,
    purchasePremium: async () => {
      const subscriptions = getAvailableSubscriptions();
      if (subscriptions && subscriptions.length > 0) {
        return await startSubscription({ subscription: subscriptions[0] });
      }
      setError("No subscription packages available");
      return false;
    },
  };
}
