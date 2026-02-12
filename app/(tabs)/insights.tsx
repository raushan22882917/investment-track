import { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useAuth } from "@/contexts/AuthContext";
import useInAppPurchase from "@/utils/useInAppPurchase";
import useRiskAnalysis, { RiskAnalysisResult } from "@/utils/useRiskAnalysis";
import usePortfolioCalc from "@/utils/usePortfolioCalc";
import { useAllAssets } from "@/utils/useAllAssets";
import { FloatingAIChat } from "@/components/FloatingAIChat";
import { Header } from "@/components/Header";
import {
  Lock,
  TrendingUp,
  AlertTriangle,
  Globe,
  PieChart,
  Sparkles,
  Activity,
  Droplets,
  Target,
  Shield,
  BarChart3,
  Zap,
  TrendingDown,
  Percent,
  GitCompare,
  RefreshCw,
} from "lucide-react-native";

// Types
interface PortfolioData {
  netWorth: number;
  totalInvested: number;
  totalReturn: number;
  totalReturnPct: number;
  totalAssets: number;
}

interface ProFeature {
  icon: any;
  title: string;
  description: string;
}

// Constants
const { width: screenWidth } = Dimensions.get('window');
const COLORS = {
  primary: '#10b981',
  danger: '#ef4444',
  warning: '#f59e0b',
  info: '#3b82f6',
  background: '#f8fafc',
  white: '#ffffff',
  border: '#e2e8f0',
  text: {
    primary: '#1e293b',
    secondary: '#64748b',
    success: '#166534',
    warning: '#92400e',
    danger: '#991b1b',
    muted: '#94a3b8',
  },
  gradient: {
    primary: '#10b981',
    secondary: '#059669',
  }
} as const;

const PRO_FEATURES: ProFeature[] = [
  {
    icon: TrendingUp,
    title: "Risk Score Analysis",
    description: "AI-powered risk assessment",
  },
  {
    icon: AlertTriangle,
    title: "Overexposure Alerts",
    description: "Get warned about concentration risks",
  },
  {
    icon: Globe,
    title: "Country Exposure",
    description: "Geographic diversification insights",
  },
  {
    icon: PieChart,
    title: "Sector Analysis",
    description: "Industry allocation breakdown",
  },
];

// Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    padding: 20,
    paddingTop: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: COLORS.text.primary,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 15,
    color: COLORS.text.secondary,
    marginTop: 6,
    fontWeight: '500',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingTop: 16,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  cardGradient: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.text.primary,
    marginLeft: 12,
    letterSpacing: -0.2,
  },
  riskScoreContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  riskScore: {
    fontSize: 48,
    fontWeight: '700',
    color: COLORS.danger,
    lineHeight: 56,
  },
  riskScoreLabel: {
    fontSize: 18,
    color: COLORS.text.secondary,
    fontWeight: '500',
  },
  suggestionItem: {
    fontSize: 14,
    color: COLORS.text.secondary,
    marginTop: 8,
    lineHeight: 20,
    paddingLeft: 8,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  statLabel: {
    fontSize: 15,
    color: COLORS.text.secondary,
    fontWeight: '500',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text.primary,
  },
  positiveValue: {
    color: COLORS.primary,
  },
  negativeValue: {
    color: COLORS.danger,
  },
  progressBar: {
    height: 10,
    backgroundColor: COLORS.border,
    borderRadius: 5,
    overflow: 'hidden',
    marginTop: 8,
  },
  progressFill: {
    height: '100%',
    borderRadius: 5,
  },
  warningBox: {
    backgroundColor: '#fef2f2',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.danger,
  },
  warningText: {
    fontSize: 14,
    color: COLORS.text.danger,
    lineHeight: 20,
    fontWeight: '500',
  },
  infoBox: {
    backgroundColor: '#fffbeb',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.warning,
    marginTop: 12,
  },
  infoText: {
    fontSize: 14,
    color: COLORS.text.warning,
    lineHeight: 20,
    fontWeight: '500',
  },
  successBox: {
    backgroundColor: '#f0fdf4',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
    marginTop: 12,
  },
  successText: {
    fontSize: 14,
    color: COLORS.text.success,
    lineHeight: 20,
    fontWeight: '500',
  },
  proCard: {
    backgroundColor: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
    borderRadius: 20,
    padding: 28,
    marginBottom: 24,
    alignItems: 'center',
  },
  proTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.white,
    marginTop: 20,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  proDescription: {
    fontSize: 16,
    color: '#d1fae5',
    marginTop: 10,
    textAlign: 'center',
    lineHeight: 24,
    fontWeight: '500',
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  featureContent: {
    flex: 1,
    marginLeft: 16,
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text.primary,
    marginBottom: 4,
  },
  featureDescription: {
    fontSize: 14,
    color: COLORS.text.secondary,
    lineHeight: 20,
  },
  upgradeButton: {
    backgroundColor: COLORS.primary,
    padding: 18,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 24,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  upgradeButtonDisabled: {
    backgroundColor: COLORS.text.muted,
    shadowOpacity: 0,
    elevation: 0,
  },
  upgradeButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.white,
    letterSpacing: 0.3,
  },
  restoreButton: {
    padding: 14,
    alignItems: 'center',
    marginTop: 16,
  },
  restoreButtonText: {
    fontSize: 15,
    color: COLORS.text.secondary,
    fontWeight: '500',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  loadingText: {
    fontSize: 22,
    fontWeight: '600',
    color: COLORS.text.primary,
    marginBottom: 20,
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  subText: {
    fontSize: 15,
    color: COLORS.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  metricItem: {
    width: '48%',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  metricLabel: {
    fontSize: 13,
    color: COLORS.text.secondary,
    fontWeight: '500',
    marginBottom: 6,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text.primary,
  },
});

export default function InsightsScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const {
    isSubscribed,
    getAvailableSubscriptions,
    startSubscription,
    isPurchasing,
    restorePurchases,
  } = useInAppPurchase();
  const { analyzeRisk } = useRiskAnalysis();
  const { calculatePortfolio } = usePortfolioCalc();
  const { assets } = useAllAssets(user?.id);
  
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [riskAnalysis, setRiskAnalysis] = useState<RiskAnalysisResult | null>(null);
  const [portfolioData, setPortfolioData] = useState<PortfolioData | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Calculate portfolio data locally from assets
  const calculateLocalPortfolio = useCallback(() => {
    if (!assets || assets.length === 0) return null;

    const totalInvested = assets.reduce((sum, a) => sum + Number(a.invested_amount || 0), 0);
    const totalCurrent = assets.reduce((sum, a) => {
      const value = Number(a.current_value || a.invested_amount || 0);
      return sum + value;
    }, 0);
    const totalReturn = totalCurrent - totalInvested;
    const totalReturnPct = totalInvested > 0 ? (totalReturn / totalInvested) * 100 : 0;

    return {
      netWorth: totalCurrent,
      totalInvested,
      totalReturn,
      totalReturnPct,
      totalAssets: assets.length,
    };
  }, [assets]);

  const fetchInsights = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    try {
      setError(null);
      
      // Try to fetch risk analysis, but don't fail if it errors
      try {
        const riskData = await analyzeRisk();
        setRiskAnalysis(riskData);
      } catch (riskErr) {
        console.warn("Risk analysis failed:", riskErr);
        // Continue without risk data
      }

      // Calculate portfolio data locally instead of using edge function
      const localPortfolio = calculateLocalPortfolio();
      setPortfolioData(localPortfolio);
      
    } catch (err: any) {
      console.error("Error fetching insights:", err);
      setError(err.message || "Failed to load insights. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id, analyzeRisk, calculateLocalPortfolio]);

  useEffect(() => {
    if (isSubscribed) {
      fetchInsights();
    } else {
      setLoading(false);
    }
  }, [user, isSubscribed, fetchInsights]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchInsights();
  }, [fetchInsights]);

  const handleUpgrade = useCallback(async () => {
    try {
      const subscriptions = getAvailableSubscriptions();
      if (subscriptions && subscriptions.length > 0) {
        const success = await startSubscription({
          subscription: subscriptions[0],
        });
        if (success) {
          alert("Successfully upgraded to Pro!");
        }
      } else {
        alert("No subscription packages available. Please check your RevenueCat configuration.");
      }
    } catch (err: any) {
      console.error("Error upgrading:", err);
      alert(err.message || "Failed to upgrade. Please try again.");
    }
  }, [getAvailableSubscriptions, startSubscription]);

  const handleRestore = useCallback(async () => {
    const success = await restorePurchases();
    if (success) {
      alert("Purchases restored successfully!");
    } else {
      alert("No purchases found to restore.");
    }
  }, [restorePurchases]);

  const getRiskLevelColor = (level: string) => {
    switch (level) {
      case "High":
        return COLORS.danger;
      case "Medium":
        return COLORS.warning;
      case "Low":
        return COLORS.primary;
      default:
        return COLORS.text.primary;
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const renderUnauthorizedView = () => (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <Header title="AI Insights" showProfile={true} />
      <StatusBar style="dark" />
      <View style={styles.centerContainer}>
        <Shield size={64} color={COLORS.text.muted} />
        <Text style={styles.loadingText}>Sign in to view insights</Text>
        <Text style={styles.subText}>
          Please log in to access AI-powered portfolio insights
        </Text>
      </View>
      <FloatingAIChat />
    </View>
  );

  const renderLoadingView = () => (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <Header title="AI Insights" showProfile={true} />
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={[styles.loadingText, { marginTop: 20 }]}>Loading Insights</Text>
        <Text style={styles.subText}>Analyzing your portfolio data...</Text>
      </View>
      <FloatingAIChat />
    </View>
  );

  const renderUpgradeView = () => (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <Header title="AI Insights" showProfile={true} />
      <StatusBar style="dark" />

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 80 }]}
      >
        <View style={[styles.proCard, { backgroundColor: COLORS.primary }]}>
          <View style={{ alignItems: "center", marginBottom: 20 }}>
            <Lock size={56} color={COLORS.white} />
            <Text style={styles.proTitle}>Upgrade to Pro</Text>
            <Text style={styles.proDescription}>
              Get AI-powered insights and advanced analytics
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={[styles.cardTitle, { marginBottom: 20 }]}>Pro Features</Text>
          
          {PRO_FEATURES.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <View
                key={index}
                style={[
                  styles.featureItem,
                  index === 0 && { borderTopWidth: 0 }
                ]}
              >
                <View style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  backgroundColor: '#f0fdf4',
                  justifyContent: 'center',
                  alignItems: 'center',
                }}>
                  <Icon size={20} color={COLORS.primary} />
                </View>
                <View style={styles.featureContent}>
                  <Text style={styles.featureTitle}>{feature.title}</Text>
                  <Text style={styles.featureDescription}>{feature.description}</Text>
                </View>
              </View>
            );
          })}
        </View>

        <TouchableOpacity
          onPress={handleUpgrade}
          disabled={isPurchasing}
          style={[
            styles.upgradeButton,
            isPurchasing && styles.upgradeButtonDisabled
          ]}
        >
          {isPurchasing ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.upgradeButtonText}>Upgrade to Pro</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleRestore}
          disabled={isPurchasing}
          style={styles.restoreButton}
        >
          <Text style={styles.restoreButtonText}>Restore Purchases</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );

  // Handle different view states
  if (!user) {
    return renderUnauthorizedView();
  }

  if (loading) {
    return renderLoadingView();
  }

  if (!isSubscribed) {
    return renderUpgradeView();
  }

  // Helper functions for rendering components
  const renderProgressBar = (percentage: number, color: string = COLORS.primary) => (
    <View style={styles.progressBar}>
      <View
        style={[
          styles.progressFill,
          { width: `${Math.min(percentage, 100)}%`, backgroundColor: color }
        ]}
      />
    </View>
  );

  const renderRiskScoreCard = () => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Target size={24} color={COLORS.danger} />
        <Text style={styles.cardTitle}>Overall Risk Score</Text>
      </View>
      <View style={styles.riskScoreContainer}>
        <Text style={styles.riskScore}>{riskAnalysis?.overallRiskScore}</Text>
        <Text style={styles.riskScoreLabel}>/ 10</Text>
      </View>
      {riskAnalysis?.suggestions && riskAnalysis.suggestions.length > 0 && (
        <View style={{ marginTop: 20 }}>
          <Text style={[styles.cardTitle, { fontSize: 16, marginBottom: 12 }]}>Recommendations</Text>
          {riskAnalysis.suggestions.map((suggestion, idx) => (
            <Text key={idx} style={styles.suggestionItem}>
              • {suggestion}
            </Text>
          ))}
        </View>
      )}
    </View>
  );

  const renderPortfolioSummaryCard = () => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <BarChart3 size={24} color={COLORS.primary} />
        <Text style={styles.cardTitle}>Portfolio Summary</Text>
      </View>
      
      <View style={styles.metricGrid}>
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>Net Worth</Text>
          <Text style={styles.metricValue}>
            {formatCurrency(portfolioData?.netWorth || 0)}
          </Text>
        </View>
        
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>Total Invested</Text>
          <Text style={styles.metricValue}>
            {formatCurrency(portfolioData?.totalInvested || 0)}
          </Text>
        </View>
        
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>Total Return</Text>
          <Text style={[
            styles.metricValue,
            (portfolioData?.totalReturn || 0) >= 0 ? styles.positiveValue : styles.negativeValue
          ]}>
            {formatCurrency(portfolioData?.totalReturn || 0)}
          </Text>
        </View>
        
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>Return %</Text>
          <Text style={[
            styles.metricValue,
            (portfolioData?.totalReturnPct || 0) >= 0 ? styles.positiveValue : styles.negativeValue
          ]}>
            {portfolioData?.totalReturnPct.toFixed(2)}%
          </Text>
        </View>
      </View>
    </View>
  );

  const renderExposureCard = (
    title: string,
    icon: any,
    data: Record<string, number>,
    iconColor: string = COLORS.primary
  ) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        {icon}
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      
      {Object.entries(data)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5) // Show top 5
        .map(([key, value], index) => (
          <View key={index} style={{ marginBottom: 16 }}>
            <View style={styles.statRow}>
              <Text style={[styles.statLabel, { fontWeight: "600" }]}>
                {key.replace(/_/g, " ")}
              </Text>
              <Text style={styles.statValue}>{value.toFixed(1)}%</Text>
            </View>
            {renderProgressBar(value)}
          </View>
        ))}
    </View>
  );

  // Main render for subscribed users
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <Header 
        title="AI Insights" 
        showProfile={true}
        rightAction={
          <TouchableOpacity
            onPress={onRefresh}
            disabled={refreshing}
            style={{ padding: 8 }}
          >
            {refreshing ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <RefreshCw size={20} color="#6b7280" />
            )}
          </TouchableOpacity>
        }
      />
      <StatusBar style="dark" />

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 80 }]}
      >
        {error && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <AlertTriangle size={24} color={COLORS.danger} />
              <Text style={styles.cardTitle}>Error</Text>
            </View>
            <Text style={styles.suggestionItem}>{error}</Text>
            <TouchableOpacity onPress={fetchInsights} style={{ marginTop: 16 }}>
              <Text style={[styles.suggestionItem, { color: COLORS.primary }]}>Try Again</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Overall Risk Score */}
        {riskAnalysis && renderRiskScoreCard()}

        {/* Portfolio Summary */}
        {portfolioData && renderPortfolioSummaryCard()}

        {/* Volatility Risk */}
        {riskAnalysis?.volatilityRisk && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Activity size={24} color={COLORS.warning} />
              <Text style={styles.cardTitle}>Volatility Risk</Text>
            </View>
            
            <View style={styles.metricGrid}>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Risk Level</Text>
                <Text style={[styles.metricValue, { color: getRiskLevelColor(riskAnalysis.volatilityRisk.level) }]}>
                  {riskAnalysis.volatilityRisk.level}
                </Text>
              </View>
              
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Volatility Score</Text>
                <Text style={styles.metricValue}>{riskAnalysis.volatilityRisk.score.toFixed(1)}</Text>
              </View>
              
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Estimated Swing</Text>
                <Text style={styles.metricValue}>±{riskAnalysis.volatilityRisk.estimatedSwing.toFixed(1)}%</Text>
              </View>
            </View>
          </View>
        )}

        {/* Liquidity Risk */}
        {riskAnalysis?.liquidityRisk && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Droplets size={24} color={COLORS.info} />
              <Text style={styles.cardTitle}>Liquidity Risk</Text>
            </View>
            
            <View style={styles.metricGrid}>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Liquidity Score</Text>
                <Text style={styles.metricValue}>{riskAnalysis.liquidityRisk.score}/100</Text>
              </View>
              
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Illiquid Assets</Text>
                <Text style={styles.metricValue}>{riskAnalysis.liquidityRisk.illiquidPercent.toFixed(1)}%</Text>
              </View>
            </View>
            
            {riskAnalysis.liquidityRisk.warning && (
              <View style={styles.infoBox}>
                <Text style={styles.infoText}>⚠️ {riskAnalysis.liquidityRisk.warning}</Text>
              </View>
            )}
          </View>
        )}

        {/* Concentration Risk */}
        {riskAnalysis?.concentrationRisk?.hasRisk && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <AlertTriangle size={24} color={COLORS.danger} />
              <Text style={styles.cardTitle}>Concentration Risk</Text>
            </View>
            
            <View style={styles.warningBox}>
              <Text style={styles.warningText}>
                ⚠️ {riskAnalysis.concentrationRisk.topAsset} represents{" "}
                {riskAnalysis.concentrationRisk.topAssetPercent.toFixed(1)}% of your portfolio.
                Consider diversifying to reduce concentration risk.
              </Text>
            </View>
          </View>
        )}

        {/* Diversification Score */}
        {riskAnalysis?.diversificationScore !== undefined && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Shield size={24} color={COLORS.primary} />
              <Text style={styles.cardTitle}>Diversification Score</Text>
            </View>
            
            <View style={styles.riskScoreContainer}>
              <Text style={[styles.riskScore, { color: COLORS.primary }]}>
                {riskAnalysis.diversificationScore}
              </Text>
              <Text style={styles.riskScoreLabel}>/ 100</Text>
            </View>
            
            {renderProgressBar(riskAnalysis.diversificationScore)}
          </View>
        )}

        {/* Asset Class Breakdown */}
        {riskAnalysis?.assetClassRisk && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <PieChart size={24} color={COLORS.primary} />
              <Text style={styles.cardTitle}>Asset Class Breakdown</Text>
            </View>
            
            {Object.entries(riskAnalysis.assetClassRisk.breakdown).map(([assetClass, percentage], index) => (
              <View key={index} style={{ marginBottom: 16 }}>
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { fontWeight: "600", textTransform: "capitalize" }]}>
                    {assetClass.replace(/_/g, " ")}
                  </Text>
                  <Text style={styles.statValue}>{percentage.toFixed(1)}%</Text>
                </View>
                {renderProgressBar(percentage)}
              </View>
            ))}
            
            {riskAnalysis.assetClassRisk.insights && (
              <View style={styles.successBox}>
                <Text style={styles.successText}>💡 {riskAnalysis.assetClassRisk.insights}</Text>
              </View>
            )}
          </View>
        )}

        {/* Country Exposure */}
        {riskAnalysis?.countryExposure && Object.keys(riskAnalysis.countryExposure).length > 0 && (
          renderExposureCard(
            "Country Exposure",
            <Globe size={24} color={COLORS.primary} />,
            riskAnalysis.countryExposure
          )
        )}

        {/* Sector Exposure */}
        {riskAnalysis?.sectorExposure && Object.keys(riskAnalysis.sectorExposure).length > 0 && (
          renderExposureCard(
            "Sector Exposure",
            <TrendingUp size={24} color={COLORS.primary} />,
            riskAnalysis.sectorExposure
          )
        )}

        {/* Instrument Exposure */}
        {riskAnalysis?.instrumentExposure && Object.keys(riskAnalysis.instrumentExposure).length > 0 && (
          renderExposureCard(
            "Instrument Exposure",
            <Zap size={24} color={COLORS.primary} />,
            riskAnalysis.instrumentExposure
          )
        )}

        {/* Beta (Market Sensitivity) */}
        {riskAnalysis?.beta && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <GitCompare size={24} color={COLORS.info} />
              <Text style={styles.cardTitle}>Beta (Market Sensitivity)</Text>
            </View>
            
            <View style={styles.riskScoreContainer}>
              <Text style={[styles.riskScore, { 
                color: riskAnalysis.beta.value > 1.2 ? COLORS.danger : 
                       riskAnalysis.beta.value < 0.8 ? COLORS.primary : COLORS.warning,
                fontSize: 40 
              }]}>
                {riskAnalysis.beta.value.toFixed(2)}
              </Text>
              <Text style={styles.riskScoreLabel}>vs Market (1.0)</Text>
            </View>
            
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>💡 {riskAnalysis.beta.insights}</Text>
            </View>
            
            <View style={{ marginTop: 16 }}>
              <Text style={[styles.statLabel, { marginBottom: 8 }]}>Interpretation:</Text>
              <Text style={styles.suggestionItem}>
                • Beta &gt; 1.0: More volatile than market
              </Text>
              <Text style={styles.suggestionItem}>
                • Beta = 1.0: Moves with market
              </Text>
              <Text style={styles.suggestionItem}>
                • Beta &lt; 1.0: Less volatile than market
              </Text>
            </View>
          </View>
        )}

        {/* Sharpe Ratio (Risk-Adjusted Returns) */}
        {riskAnalysis?.sharpeRatio && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Percent size={24} color={COLORS.primary} />
              <Text style={styles.cardTitle}>Sharpe Ratio</Text>
            </View>
            
            <View style={styles.metricGrid}>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Sharpe Ratio</Text>
                <Text style={[styles.metricValue, { 
                  color: riskAnalysis.sharpeRatio.value > 1.0 ? COLORS.primary : 
                         riskAnalysis.sharpeRatio.value > 0.5 ? COLORS.warning : COLORS.danger 
                }]}>
                  {riskAnalysis.sharpeRatio.value.toFixed(2)}
                </Text>
              </View>
              
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Expected Return</Text>
                <Text style={styles.metricValue}>{riskAnalysis.sharpeRatio.expectedReturn.toFixed(1)}%</Text>
              </View>
            </View>
            
            <View style={styles.successBox}>
              <Text style={styles.successText}>💡 {riskAnalysis.sharpeRatio.insights}</Text>
            </View>
            
            <View style={{ marginTop: 16 }}>
              <Text style={[styles.statLabel, { marginBottom: 8 }]}>What is Sharpe Ratio?</Text>
              <Text style={styles.suggestionItem}>
                Measures risk-adjusted returns. Higher is better.
              </Text>
              <Text style={styles.suggestionItem}>
                • &gt; 1.0: Excellent • 0.5-1.0: Good • &lt; 0.5: Poor
              </Text>
            </View>
          </View>
        )}

        {/* Maximum Drawdown */}
        {riskAnalysis?.maxDrawdown && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <TrendingDown size={24} color={COLORS.danger} />
              <Text style={styles.cardTitle}>Maximum Drawdown</Text>
            </View>
            
            <View style={styles.riskScoreContainer}>
              <Text style={[styles.riskScore, { color: COLORS.danger, fontSize: 40 }]}>
                {riskAnalysis.maxDrawdown.value.toFixed(1)}%
              </Text>
              <Text style={styles.riskScoreLabel}>Worst-Case Decline</Text>
            </View>
            
            <View style={styles.warningBox}>
              <Text style={styles.warningText}>⚠️ {riskAnalysis.maxDrawdown.insights}</Text>
            </View>
            
            <View style={{ marginTop: 16 }}>
              <Text style={[styles.statLabel, { marginBottom: 8 }]}>What does this mean?</Text>
              <Text style={styles.suggestionItem}>
                This is the estimated maximum loss your portfolio could experience in a severe market downturn.
              </Text>
            </View>
          </View>
        )}

        {/* Correlation Analysis */}
        {riskAnalysis?.correlation && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Activity size={24} color={COLORS.info} />
              <Text style={styles.cardTitle}>Correlation Analysis</Text>
            </View>
            
            <View style={styles.metricGrid}>
              <View style={[styles.metricItem, { width: '100%' }]}>
                <Text style={styles.metricLabel}>Average Correlation</Text>
                <Text style={[styles.metricValue, { 
                  color: riskAnalysis.correlation.avgCorrelation > 0.6 ? COLORS.danger : 
                         riskAnalysis.correlation.avgCorrelation < 0.3 ? COLORS.primary : COLORS.warning 
                }]}>
                  {riskAnalysis.correlation.avgCorrelation.toFixed(2)}
                </Text>
              </View>
            </View>
            
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>💡 {riskAnalysis.correlation.insights}</Text>
            </View>
            
            <View style={{ marginTop: 16 }}>
              <Text style={[styles.statLabel, { marginBottom: 8 }]}>Correlation Matrix (Major Assets):</Text>
              {Object.entries(riskAnalysis.correlation.matrix).slice(0, 3).map(([asset1, correlations]) => (
                <View key={asset1} style={{ marginBottom: 8 }}>
                  <Text style={[styles.suggestionItem, { fontWeight: '600' }]}>{asset1}:</Text>
                  {Object.entries(correlations).slice(0, 3).map(([asset2, corr]) => (
                    asset1 !== asset2 && (
                      <Text key={asset2} style={styles.suggestionItem}>
                        • vs {asset2}: {corr.toFixed(2)} {corr > 0.5 ? '(High)' : corr < 0 ? '(Negative)' : '(Low)'}
                      </Text>
                    )
                  ))}
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Stress Test Scenarios */}
        {riskAnalysis?.stressTests && riskAnalysis.stressTests.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <AlertTriangle size={24} color={COLORS.warning} />
              <Text style={styles.cardTitle}>Stress Test Scenarios</Text>
            </View>
            
            <Text style={[styles.statLabel, { marginBottom: 16 }]}>
              How would your portfolio perform in extreme scenarios?
            </Text>
            
            {riskAnalysis.stressTests.map((test, index) => {
              const isNegative = test.impact < 0;
              return (
                <View
                  key={index}
                  style={{
                    backgroundColor: isNegative ? '#fef2f2' : '#f0fdf4',
                    borderRadius: 12,
                    padding: 16,
                    marginBottom: 12,
                    borderWidth: 1,
                    borderColor: isNegative ? '#fecaca' : '#bbf7d0',
                  }}
                >
                  <Text style={{
                    fontSize: 16,
                    fontWeight: '600',
                    color: COLORS.text.primary,
                    marginBottom: 4,
                  }}>
                    {test.name}
                  </Text>
                  <Text style={{
                    fontSize: 13,
                    color: COLORS.text.secondary,
                    marginBottom: 8,
                  }}>
                    {test.description}
                  </Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{
                      fontSize: 14,
                      color: COLORS.text.secondary,
                    }}>
                      Portfolio Impact:
                    </Text>
                    <Text style={{
                      fontSize: 18,
                      fontWeight: '700',
                      color: isNegative ? COLORS.danger : COLORS.primary,
                    }}>
                      {isNegative ? '' : '+'}{test.impact.toFixed(1)}%
                    </Text>
                  </View>
                  <Text style={{
                    fontSize: 13,
                    color: isNegative ? COLORS.text.danger : COLORS.text.success,
                    marginTop: 4,
                  }}>
                    ≈ {isNegative ? '-' : '+'}${Math.abs(test.impactAmount).toFixed(0)}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {/* Country Exposure with Insights */}
        {riskAnalysis?.countryExposure && Object.keys(riskAnalysis.countryExposure).length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Globe size={24} color={COLORS.primary} />
              <Text style={styles.cardTitle}>Country Exposure</Text>
            </View>
            
            {riskAnalysis.countryInsights && (
              <View style={styles.infoBox}>
                <Text style={styles.infoText}>🌍 {riskAnalysis.countryInsights}</Text>
              </View>
            )}
            
            <View style={{ marginTop: 16 }}>
              {Object.entries(riskAnalysis.countryExposure)
                .sort(([, a], [, b]) => b - a)
                .slice(0, 5)
                .map(([country, percentage], index) => (
                  <View key={index} style={{ marginBottom: 16 }}>
                    <View style={styles.statRow}>
                      <Text style={[styles.statLabel, { fontWeight: "600" }]}>
                        {country}
                      </Text>
                      <Text style={styles.statValue}>{percentage.toFixed(1)}%</Text>
                    </View>
                    {renderProgressBar(percentage, percentage > 50 ? COLORS.warning : COLORS.primary)}
                  </View>
                ))}
            </View>
          </View>
        )}

        {/* Sector Exposure with Insights */}
        {riskAnalysis?.sectorExposure && Object.keys(riskAnalysis.sectorExposure).length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <TrendingUp size={24} color={COLORS.primary} />
              <Text style={styles.cardTitle}>Sector Exposure</Text>
            </View>
            
            {riskAnalysis.sectorInsights && (
              <View style={styles.warningBox}>
                <Text style={styles.warningText}>⚠️ {riskAnalysis.sectorInsights}</Text>
              </View>
            )}
            
            <View style={{ marginTop: 16 }}>
              {Object.entries(riskAnalysis.sectorExposure)
                .sort(([, a], [, b]) => b - a)
                .slice(0, 5)
                .map(([sector, percentage], index) => (
                  <View key={index} style={{ marginBottom: 16 }}>
                    <View style={styles.statRow}>
                      <Text style={[styles.statLabel, { fontWeight: "600" }]}>
                        {sector.replace(/_/g, " ")}
                      </Text>
                      <Text style={styles.statValue}>{percentage.toFixed(1)}%</Text>
                    </View>
                    {renderProgressBar(percentage, percentage > 35 ? COLORS.danger : COLORS.primary)}
                  </View>
                ))}
            </View>
          </View>
        )}
      </ScrollView>
      <FloatingAIChat />
    </View>
  );
}
