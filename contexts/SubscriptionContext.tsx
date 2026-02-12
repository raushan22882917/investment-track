import React, { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { useSubscription, RevenueCatCustomerInfo } from "@/utils/useSubscription";

interface SubscriptionContextType {
  subscription: ReturnType<typeof useSubscription>["subscription"];
  loading: boolean;
  error: string | null;
  isPro: boolean;
  isPremium: boolean;
  isActive: boolean;
  canAccessProFeatures: boolean;
  refreshSubscription: () => Promise<void>;
  updateFromRevenueCat: (customerInfo: RevenueCatCustomerInfo) => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const subscriptionHook = useSubscription(user?.id);

  const refreshSubscription = async () => {
    await subscriptionHook.fetchSubscription();
  };

  const updateFromRevenueCat = async (customerInfo: RevenueCatCustomerInfo) => {
    await subscriptionHook.updateSubscriptionFromRevenueCat(customerInfo);
  };

  const value: SubscriptionContextType = {
    subscription: subscriptionHook.subscription,
    loading: subscriptionHook.loading,
    error: subscriptionHook.error,
    isPro: subscriptionHook.isPro,
    isPremium: subscriptionHook.isPremium,
    isActive: subscriptionHook.isActive,
    canAccessProFeatures: subscriptionHook.canAccessProFeatures,
    refreshSubscription,
    updateFromRevenueCat,
  };

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscriptionContext() {
  const context = useContext(SubscriptionContext);
  if (context === undefined) {
    throw new Error("useSubscriptionContext must be used within a SubscriptionProvider");
  }
  return context;
}
