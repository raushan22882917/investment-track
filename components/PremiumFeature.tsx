import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Crown, Lock } from "lucide-react-native";
import { useSubscriptionContext } from "@/contexts/SubscriptionContext";

interface PremiumFeatureProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  title?: string;
  description?: string;
  showUpgradeButton?: boolean;
}

export function PremiumFeature({ 
  children, 
  fallback, 
  title = "Premium Feature", 
  description = "Upgrade to unlock this feature",
  showUpgradeButton = true 
}: PremiumFeatureProps) {
  const { canAccessProFeatures, isPremium, subscription } = useSubscriptionContext();

  if (canAccessProFeatures) {
    return <>{children}</>;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  return (
    <View style={styles.lockedContainer}>
      <View style={styles.lockedContent}>
        <View style={styles.iconContainer}>
          <Lock size={24} color="#6b7280" />
          <Crown size={16} color="#f59e0b" style={styles.crownIcon} />
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
        
        {showUpgradeButton && (
          <TouchableOpacity style={styles.upgradeButton}>
            <Crown size={16} color="#ffffff" />
            <Text style={styles.upgradeText}>Upgrade to {isPremium ? 'Premium' : 'Pro'}</Text>
          </TouchableOpacity>
        )}
        
        {subscription?.status === 'expired' && (
          <Text style={styles.expiredText}>
            Your subscription has expired. Renew to continue accessing premium features.
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lockedContainer: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  lockedContent: {
    alignItems: 'center',
  },
  iconContainer: {
    position: 'relative',
    marginBottom: 12,
  },
  crownIcon: {
    position: 'absolute',
    top: -8,
    right: -8,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 20,
  },
  upgradeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10b981',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 8,
  },
  upgradeText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  expiredText: {
    fontSize: 12,
    color: '#ef4444',
    textAlign: 'center',
    marginTop: 12,
    fontStyle: 'italic',
  },
});
