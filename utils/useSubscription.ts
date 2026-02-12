import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export interface Subscription {
  id: string;
  user_id: string;
  status: 'basic' | 'pro' | 'premium' | 'expired' | 'trial';
  product_id?: string;
  entitlement_id?: string;
  expiration_date?: string;
  original_purchase_date?: string;
  store?: string;
  is_trial?: boolean;
  will_renew?: boolean;
  price?: number;
  currency?: string;
  billing_period?: string;
  price_per_period?: number;
  latest_purchase_info?: any;
  management_url?: string;
  created_at: string;
  updated_at: string;
}

export interface RevenueCatCustomerInfo {
  entitlements: {
    all: Record<string, {
      identifier: string;
      isActive: boolean;
      willRenew: boolean;
      periodType: string;
      latestPurchaseDate: string;
      originalPurchaseDate: string;
      expirationDate?: string;
      store: string;
      productIdentifier: string;
    }>;
  };
  allPurchaseDates: Record<string, string>;
  firstSeen: string;
  originalAppUserId: string;
  requestDate: string;
  managementURL: string;
}

export function useSubscription(userId?: string) {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSubscription = useCallback(async () => {
    if (!userId) return;

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("user_id", userId)
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116 = no rows returned
        throw fetchError;
      }

      // If no subscription exists, create a basic one
      if (!data) {
        const { data: newSub, error: insertError } = await supabase
          .from("subscriptions")
          .insert({
            user_id: userId,
            status: 'basic',
            entitlement_id: 'basic',
          })
          .select()
          .single();

        if (insertError) throw insertError;
        setSubscription(newSub);
      } else {
        setSubscription(data);
      }
    } catch (err: any) {
      console.error("Error fetching subscription:", err);
      setError(err.message || "Failed to fetch subscription");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const updateSubscriptionFromRevenueCat = useCallback(async (customerInfo: RevenueCatCustomerInfo) => {
    if (!userId) return;

    setLoading(true);
    setError(null);

    try {
      // Check for pro entitlement
      const proEntitlement = customerInfo.entitlements.all['pro'] || 
                            customerInfo.entitlements.all['asset-tracker Pro'];
      const premiumEntitlement = customerInfo.entitlements.all['premium'];
      
      let status: Subscription['status'] = 'basic';
      let entitlementId = 'basic';
      let expirationDate: string | undefined;
      let willRenew = false;
      let isTrial = false;
      let productId: string | undefined;
      let store: string | undefined;
      let latestPurchaseInfo: any = undefined;
      let managementUrl = customerInfo.managementURL;

      console.log('[RevenueCat] Entitlements found:', {
        proEntitlement: proEntitlement?.isActive,
        premiumEntitlement: premiumEntitlement?.isActive,
        allEntitlements: Object.keys(customerInfo.entitlements.all)
      });

      if (premiumEntitlement?.isActive) {
        status = 'premium';
        entitlementId = 'premium';
        expirationDate = premiumEntitlement.expirationDate;
        willRenew = premiumEntitlement.willRenew;
        productId = premiumEntitlement.productIdentifier;
        store = premiumEntitlement.store;
        latestPurchaseInfo = premiumEntitlement;
      } else if (proEntitlement?.isActive) {
        status = 'pro';
        entitlementId = 'pro';
        expirationDate = proEntitlement.expirationDate;
        willRenew = proEntitlement.willRenew;
        productId = proEntitlement.productIdentifier;
        store = proEntitlement.store;
        latestPurchaseInfo = proEntitlement;
        
        // Check if it's a trial
        if (proEntitlement.periodType === 'TRIAL') {
          isTrial = true;
        }
      } else {
        // Check if previously had subscription but now expired
        const hasExpiredEntitlement = Object.values(customerInfo.entitlements.all).some(
          ent => !ent.isActive && ent.expirationDate && new Date(ent.expirationDate) < new Date()
        );
        
        if (hasExpiredEntitlement) {
          status = 'expired';
        } else {
          // Check if there's an active subscription in Supabase that might still be valid today
          try {
            const { data: existingSub } = await supabase
              .from("subscriptions")
              .select("expiration_date, status")
              .eq("user_id", userId)
              .single();
            
            if (existingSub?.expiration_date) {
              const expirationDate = new Date(existingSub.expiration_date);
              const today = new Date();
              const isSameDay = expirationDate.toDateString() === today.toDateString();
              
              // If expired today, keep it as active for grace period
              if (existingSub.status === 'expired' && isSameDay) {
                status = 'pro'; // Keep as pro for today
              }
            }
          } catch (error) {
            // Ignore error and proceed with expired status
          }
        }
      }

      const updateData = {
        status,
        entitlement_id: entitlementId,
        product_id: productId,
        expiration_date: expirationDate,
        will_renew: willRenew,
        is_trial: isTrial,
        store,
        latest_purchase_info: latestPurchaseInfo,
        management_url: managementUrl,
        updated_at: new Date().toISOString(),
      };

      const { data, error: updateError } = await supabase
        .from("subscriptions")
        .upsert({
          user_id: userId,
          ...updateData,
        }, {
          onConflict: 'user_id'
        })
        .select()
        .single();

      if (updateError) throw updateError;
      setSubscription(data);

    } catch (err: any) {
      console.error("Error updating subscription from RevenueCat:", err);
      setError(err.message || "Failed to update subscription");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const isPro = subscription?.status === 'pro' || subscription?.status === 'premium';
  const isPremium = subscription?.status === 'premium';
  
  // Check if subscription is active (not expired and not basic)
  const isActive = subscription?.status !== 'expired' && subscription?.status !== 'basic';
  
  // Add grace period for expiration (same day)
  let isCurrentlyActive = isActive;
  if (subscription?.expiration_date) {
    const expirationDate = new Date(subscription.expiration_date);
    const today = new Date();
    const isSameDay = expirationDate.toDateString() === today.toDateString();
    
    // If expired today, still consider it active (grace period)
    if (subscription?.status === 'expired' && isSameDay) {
      isCurrentlyActive = true;
    }
  }
  
  const canAccessProFeatures = isPro || isPremium || isCurrentlyActive;

  useEffect(() => {
    if (userId) {
      fetchSubscription();
      
      // Set up periodic check for subscription status (every hour)
      const interval = setInterval(() => {
        checkAndUpdateSubscriptionStatus();
      }, 60 * 60 * 1000); // Every hour
      
      return () => clearInterval(interval);
    }
  }, [userId, fetchSubscription]);

  const checkAndUpdateSubscriptionStatus = useCallback(async () => {
    if (!subscription || !userId) return;
    
    // If subscription has expiration date, check if it needs updating
    if (subscription.expiration_date) {
      const expirationDate = new Date(subscription.expiration_date);
      const today = new Date();
      const isSameDay = expirationDate.toDateString() === today.toDateString();
      
      // If it's the day after expiration and status is still 'pro', update to 'expired'
      if (!isSameDay && expirationDate < today && (subscription.status === 'pro' || subscription.status === 'premium')) {
        try {
          const { error } = await supabase
            .from("subscriptions")
            .update({ 
              status: 'expired',
              updated_at: new Date().toISOString()
            })
            .eq("user_id", userId);
            
          if (!error) {
            await fetchSubscription(); // Refresh the subscription data
          }
        } catch (error) {
          console.error("Error updating expired subscription:", error);
        }
      }
    }
  }, [subscription, userId, fetchSubscription]);

  return {
    subscription,
    loading,
    error,
    fetchSubscription,
    updateSubscriptionFromRevenueCat,
    isPro,
    isPremium,
    isActive: isCurrentlyActive,
    canAccessProFeatures,
  };
}
