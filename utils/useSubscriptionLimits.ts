import { useMemo } from 'react';
import useInAppPurchase from './useInAppPurchase';

export type SubscriptionTier = 'free' | 'pro' | 'lifetime';

export interface SubscriptionLimits {
  tier: SubscriptionTier;
  maxAssets: number;
  canAddAsset: (currentCount: number) => boolean;
  getRemainingAssets: (currentCount: number) => number;
  getUpgradeMessage: (currentCount: number) => string | null;
}

export function useSubscriptionLimits(): SubscriptionLimits {
  const { isSubscribed, isReady } = useInAppPurchase();
  
  // Determine subscription tier
  // For now, we'll treat all subscriptions as 'pro'
  // In the future, you can check subscription.product_id to differentiate
  const tier: SubscriptionTier = useMemo(() => {
    // If RevenueCat isn't ready yet, default to free
    if (!isReady) return 'free';
    
    if (!isSubscribed) return 'free';
    // TODO: Check if lifetime subscription based on product_id
    // For now, all subscriptions are 'pro'
    return 'pro';
  }, [isSubscribed, isReady]);
  
  // Define limits per tier
  const limits = useMemo(() => {
    switch (tier) {
      case 'free':
        return { max: 2, name: 'Free' };
      case 'pro':
        return { max: 10, name: 'Pro' };
      case 'lifetime':
        return { max: Infinity, name: 'Lifetime' };
      default:
        return { max: 2, name: 'Free' };
    }
  }, [tier]);
  
  const canAddAsset = (currentCount: number): boolean => {
    return currentCount < limits.max;
  };
  
  const getRemainingAssets = (currentCount: number): number => {
    if (limits.max === Infinity) return Infinity;
    return Math.max(0, limits.max - currentCount);
  };
  
  const getUpgradeMessage = (currentCount: number): string | null => {
    if (currentCount >= limits.max) {
      if (tier === 'free') {
        return `You've reached the limit of ${limits.max} assets on the Free plan. Upgrade to Pro to add up to 10 assets!`;
      } else if (tier === 'pro') {
        return `You've reached the limit of ${limits.max} assets on the Pro plan. Upgrade to Lifetime for unlimited assets!`;
      }
    }
    return null;
  };
  
  return {
    tier,
    maxAssets: limits.max,
    canAddAsset,
    getRemainingAssets,
    getUpgradeMessage,
  };
}
