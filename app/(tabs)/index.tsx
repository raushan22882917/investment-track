import { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Image,
} from "react-native";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscriptionContext } from "@/contexts/SubscriptionContext";
import { useRouter } from "expo-router";
import { TrendingUp, TrendingDown, Plus, RefreshCw, User, Layers, DollarSign, Wallet, PieChart, Crown } from "lucide-react-native";
import { useAllAssets } from "@/utils/useAllAssets";
import { useMetalsPrices } from "@/utils/useMetalsPrices";
import { useMarketData } from "@/utils/useMarketData";
import { AssetImage } from "@/components/AssetImage";
import { Header } from "@/components/Header";
import { FloatingAIChat } from "@/components/FloatingAIChat";
import { useSubscriptionLimits } from "@/utils/useSubscriptionLimits";

export default function DashboardScreen() {
  const { user } = useAuth();
  const { canAccessProFeatures, isPremium, subscription } = useSubscriptionContext();
  const router = useRouter();
  const { assets, loading, refetch, updateListedPrices } = useAllAssets(user?.id);
  const { metalsData, loading: metalsLoading, lastUpdate: lastMetalsUpdate, refetch: refetchMetals } = useMetalsPrices(true);
  const { fetchBatchQuotes, loading: marketLoading } = useMarketData();
  const { tier, maxAssets, canAddAsset, getRemainingAssets, getUpgradeMessage } = useSubscriptionLimits();
  const [refreshing, setRefreshing] = useState(false);
  const [livePrices, setLivePrices] = useState<Record<string, number>>({});

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refetch(), 
        refetchMetals(), 
        fetchLivePrices(),
        updateListedPrices()
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const calculateTotals = () => {
    const totalInvested = assets.reduce(
      (sum, asset) => sum + Number(asset.invested_amount || 0),
      0
    );
    
    const totalCurrent = assets.reduce((sum, asset) => {
      let currentValue = 0;
      
      if (asset.source === "listed" && asset.ticker) {
        // Use live price for listed assets
        const livePrice = livePrices[asset.ticker];
        if (livePrice) {
          currentValue = livePrice * Number(asset.quantity || 1);
        } else {
          // Fallback to stored current value
          currentValue = Number(asset.current_value || asset.invested_amount || 0);
        }
      } else {
        // Use stored current value for non-listed assets
        currentValue = Number(asset.current_value || asset.invested_amount || 0);
      }
      
      return sum + currentValue;
    }, 0);
    
    const totalGain = totalCurrent - totalInvested;
    const gainPercentage = totalInvested > 0 ? (totalGain / totalInvested) * 100 : 0;

    return { totalInvested, totalCurrent, totalGain, gainPercentage };
  };
  
  const fetchLivePrices = async () => {
    const listedAssets = assets.filter(asset => asset.source === "listed" && asset.ticker);
    if (listedAssets.length === 0) return;
    
    try {
      const tickers = listedAssets.map(asset => asset.ticker!);
      const quotes = await fetchBatchQuotes(tickers);
      
      const priceMap: Record<string, number> = {};
      quotes.forEach(quote => {
        priceMap[quote.symbol] = quote.price;
      });
      
      setLivePrices(priceMap);
    } catch (error) {
      console.error("Error fetching live prices:", error);
    }
  };
  
  // Fetch live prices when assets change
  useEffect(() => {
    if (assets.length > 0) {
      fetchLivePrices();
    }
  }, [assets]);

  const { totalInvested, totalCurrent, totalGain, gainPercentage } = calculateTotals();

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#f9fafb",
        }}
      >
        <ActivityIndicator size="large" color="#10b981" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#f9fafb" }}>
      <Header 
        title="Dashboard" 
        showProfile={true}
        rightAction={
          <TouchableOpacity
            onPress={handleRefresh}
            disabled={refreshing}
            style={{
              padding: 8,
            }}
          >
            {refreshing ? (
              <ActivityIndicator size="small" color="#10b981" />
            ) : (
              <RefreshCw size={20} color="#6b7280" />
            )}
          </TouchableOpacity>
        }
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: 20,
          paddingBottom: 20,
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {/* Portfolio Summary - 2x2 Colorful Grid */}
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 20,
          }}
        >
          {/* Total Assets Card */}
          <View
            style={{
              flex: 1,
              minWidth: "45%",
              backgroundColor: "#8b5cf6",
              borderRadius: 16,
              padding: 16,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 6,
              }}
            >
              <Text style={{ fontSize: 11, color: "#ede9fe", fontWeight: "500" }}>
                Total Assets
              </Text>
              <Layers size={16} color="#ede9fe" />
            </View>
            <Text style={{ fontSize: 24, fontWeight: "bold", color: "#ffffff", marginBottom: 2 }}>
              {assets.length}
            </Text>
            <Text style={{ fontSize: 10, color: "#ede9fe" }}>
              Investment Items
            </Text>
          </View>

          {/* Total Value Card */}
          <View
            style={{
              flex: 1,
              minWidth: "45%",
              backgroundColor: "#10b981",
              borderRadius: 16,
              padding: 16,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 6,
              }}
            >
              <Text style={{ fontSize: 11, color: "#d1fae5", fontWeight: "500" }}>
                Current Value
              </Text>
              <DollarSign size={16} color="#d1fae5" />
            </View>
            <Text style={{ fontSize: 24, fontWeight: "bold", color: "#ffffff", marginBottom: 2 }}>
              ${totalCurrent.toFixed(2)}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              {totalGain >= 0 ? (
                <TrendingUp size={10} color="#d1fae5" />
              ) : (
                <TrendingDown size={10} color="#fecaca" />
              )}
              <Text style={{ fontSize: 10, color: totalGain >= 0 ? "#d1fae5" : "#fecaca", marginLeft: 4 }}>
                {totalGain >= 0 ? "+" : ""}${totalGain.toFixed(2)} ({gainPercentage.toFixed(2)}%)
              </Text>
            </View>
          </View>

          {/* Total Invested Card */}
          <View
            style={{
              flex: 1,
              minWidth: "45%",
              backgroundColor: "#3b82f6",
              borderRadius: 16,
              padding: 16,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 6,
              }}
            >
              <Text style={{ fontSize: 11, color: "#dbeafe", fontWeight: "500" }}>
                Total Invested
              </Text>
              <Wallet size={16} color="#dbeafe" />
            </View>
            <Text style={{ fontSize: 24, fontWeight: "bold", color: "#ffffff", marginBottom: 2 }}>
              ${totalInvested.toFixed(2)}
            </Text>
            <Text style={{ fontSize: 10, color: "#dbeafe" }}>
              Capital Deployed
            </Text>
          </View>

          {/* Total Gain/Loss Card */}
          <View
            style={{
              flex: 1,
              minWidth: "45%",
              backgroundColor: totalGain >= 0 ? "#f59e0b" : "#ef4444",
              borderRadius: 16,
              padding: 16,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 6,
              }}
            >
              <Text style={{ fontSize: 11, color: "#fef3c7", fontWeight: "500" }}>
                Total Gain/Loss
              </Text>
              <PieChart size={16} color="#fef3c7" />
            </View>
            <Text style={{ fontSize: 24, fontWeight: "bold", color: "#ffffff", marginBottom: 2 }}>
              {totalGain >= 0 ? "+" : ""}${totalGain.toFixed(2)}
            </Text>
            <Text style={{ fontSize: 10, color: "#fef3c7" }}>
              {totalGain >= 0 ? "Profit" : "Loss"} ({gainPercentage.toFixed(2)}%)
            </Text>
          </View>
        </View>

        {/* Assets List */}
        <View style={{ marginBottom: 20 }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
              minHeight: 44, // Ensure consistent height
            }}
          >
            <View>
              <Text style={{ fontSize: 18, fontWeight: "bold", color: "#111827" }}>
                Your Assets
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
                <Text style={{ fontSize: 12, color: "#6b7280" }}>
                  {assets.length} of {maxAssets === Infinity ? "∞" : maxAssets} assets
                </Text>
                {tier === "free" && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <Text style={{ fontSize: 12, color: "#f59e0b" }}>•</Text>
                    <Text style={{ fontSize: 12, color: "#f59e0b", fontWeight: "600" }}>
                      Free Plan
                    </Text>
                  </View>
                )}
                {tier === "pro" && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <Crown size={12} color="#8b5cf6" />
                    <Text style={{ fontSize: 12, color: "#8b5cf6", fontWeight: "600" }}>
                      Pro
                    </Text>
                  </View>
                )}
                {tier === "lifetime" && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <Crown size={12} color="#f59e0b" />
                    <Text style={{ fontSize: 12, color: "#f59e0b", fontWeight: "600" }}>
                      Lifetime
                    </Text>
                  </View>
                )}
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TouchableOpacity
                onPress={() => router.push("/(tabs)/all-assets")}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "#3b82f6",
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 8,
                  minHeight: 36, // Ensure consistent button height
                }}
              >
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: "600",
                    color: "#ffffff",
                  }}
                >
                  All Assets
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  if (!canAddAsset(assets.length)) {
                    const message = getUpgradeMessage(assets.length);
                    Alert.alert(
                      "Asset Limit Reached",
                      message || "You've reached your asset limit.",
                      [
                        { text: "Cancel", style: "cancel" },
                        { 
                          text: "Upgrade", 
                          onPress: () => router.push("/(tabs)/profile"),
                          style: "default"
                        }
                      ]
                    );
                    return;
                  }
                  router.push("/(tabs)/add");
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: canAddAsset(assets.length) ? "#10b981" : "#9ca3af",
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 8,
                  minHeight: 36, // Ensure consistent button height
                }}
              >
                <Plus size={16} color="#ffffff" />
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: "600",
                    color: "#ffffff",
                    marginLeft: 4,
                  }}
                >
                  Add
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {assets.length === 0 ? (
            <View
              style={{
                backgroundColor: "#ffffff",
                borderRadius: 12,
                padding: 32,
                alignItems: "center",
                borderWidth: 1,
                borderColor: "#e5e7eb",
              }}
            >
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "600",
                  color: "#111827",
                  marginBottom: 8,
                }}
              >
                No assets yet
              </Text>
              <Text
                style={{
                  fontSize: 14,
                  color: "#6b7280",
                  textAlign: "center",
                  marginBottom: 4,
                }}
              >
                Start tracking your investments by adding your first asset
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  color: "#9ca3af",
                  textAlign: "center",
                  marginBottom: 16,
                }}
              >
                {tier === "free" && `Free plan: Add up to ${maxAssets} assets`}
                {tier === "pro" && `Pro plan: Add up to ${maxAssets} assets`}
                {tier === "lifetime" && "Lifetime plan: Unlimited assets"}
              </Text>
              <TouchableOpacity
                onPress={() => router.push("/(tabs)/add")}
                style={{
                  backgroundColor: "#10b981",
                  paddingHorizontal: 20,
                  paddingVertical: 10,
                  borderRadius: 8,
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: "600", color: "#ffffff" }}>
                  Add First Asset
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {assets.map((asset) => {
                let currentValue = 0;
                let isLivePrice = false;
                
                if (asset.source === "listed" && asset.ticker) {
                  const livePrice = livePrices[asset.ticker];
                  if (livePrice) {
                    currentValue = livePrice * Number(asset.quantity || 1);
                    isLivePrice = true;
                  } else {
                    currentValue = Number(asset.current_value || asset.invested_amount || 0);
                  }
                } else {
                  currentValue = Number(asset.current_value || asset.invested_amount || 0);
                }
                
                const investedAmount = Number(asset.invested_amount);
                const gain = currentValue - investedAmount;
                const gainPercent = investedAmount > 0 ? (gain / investedAmount) * 100 : 0;

                return (
                  <TouchableOpacity
                    key={asset.id}
                    onPress={() => {
                      router.push({
                        pathname: "/asset-detail",
                        params: {
                          id: asset.id,
                          table: asset.table_name || "assets",
                        },
                      });
                    }}
                    activeOpacity={0.7}
                  >
                    <View
                      style={{
                        backgroundColor: "#ffffff",
                        borderRadius: 12,
                        padding: 16,
                        borderWidth: 1,
                        borderColor: "#e5e7eb",
                      }}
                    >
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        marginBottom: 8,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          {asset.ticker && (
                            <AssetImage
                              symbol={asset.ticker}
                              name={asset.name}
                              size={32}
                            />
                          )}
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                              <Text
                                style={{
                                  fontSize: 16,
                                  fontWeight: "600",
                                  color: "#111827",
                                }}
                              >
                                {asset.name}
                              </Text>
                              {isLivePrice && (
                                <View
                                  style={{
                                    backgroundColor: "#dcfce7",
                                    paddingHorizontal: 6,
                                    paddingVertical: 2,
                                    borderRadius: 4,
                                  }}
                                >
                                  <Text
                                    style={{
                                      fontSize: 10,
                                      fontWeight: "600",
                                      color: "#166534",
                                    }}
                                  >
                                    LIVE
                                  </Text>
                                </View>
                              )}
                              <View
                                style={{
                                  backgroundColor: asset.source === "listed" ? "#dbeafe" : "#fef3c7",
                                  paddingHorizontal: 6,
                                  paddingVertical: 2,
                                  borderRadius: 4,
                                }}
                              >
                                <Text
                                  style={{
                                    fontSize: 10,
                                    fontWeight: "600",
                                    color: asset.source === "listed" ? "#1e40af" : "#92400e",
                                  }}
                                >
                                  {asset.source === "listed" ? "LISTED" : "NON-LISTED"}
                                </Text>
                              </View>
                            </View>
                            {asset.ticker && (
                              <Text style={{ fontSize: 12, color: "#6b7280" }}>
                                {asset.ticker}
                                {isLivePrice && (
                                  <Text style={{ fontSize: 10, color: "#10b981", fontStyle: "italic" }}>
                                    {" "}• ${livePrices[asset.ticker]?.toFixed(2)}
                                  </Text>
                                )}
                              </Text>
                            )}
                          </View>
                        </View>
                      </View>
                      <View style={{ alignItems: "flex-end" }}>
                        <Text
                          style={{
                            fontSize: 16,
                            fontWeight: "600",
                            color: "#111827",
                          }}
                        >
                          ${currentValue.toFixed(2)}
                        </Text>
                        <Text
                          style={{
                            fontSize: 12,
                            color: gain >= 0 ? "#10b981" : "#ef4444",
                          }}
                        >
                          {gain >= 0 ? "+" : ""}${gain.toFixed(2)} ({gainPercent.toFixed(2)}%)
                        </Text>
                      </View>
                    </View>
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        paddingTop: 8,
                        borderTopWidth: 1,
                        borderTopColor: "#f3f4f6",
                      }}
                    >
                      <View>
                        <Text style={{ fontSize: 12, color: "#6b7280" }}>
                          Type
                        </Text>
                        <Text
                          style={{
                            fontSize: 14,
                            fontWeight: "500",
                            color: "#111827",
                          }}
                        >
                          {asset.type.replace(/_/g, " ").toUpperCase()}
                        </Text>
                      </View>
                      <View>
                        <Text style={{ fontSize: 12, color: "#6b7280" }}>
                          {asset.type === "forex" ? "Units" : "Quantity"}
                        </Text>
                        <Text
                          style={{
                            fontSize: 14,
                            fontWeight: "500",
                            color: "#111827",
                          }}
                        >
                          {Number(asset.quantity).toFixed(2)}
                        </Text>
                      </View>
                      <View>
                        <Text style={{ fontSize: 12, color: "#6b7280" }}>
                          Invested
                        </Text>
                        <Text
                          style={{
                            fontSize: 14,
                            fontWeight: "500",
                            color: "#111827",
                          }}
                        >
                          ${investedAmount.toFixed(2)}
                        </Text>
                      </View>
                    </View>
                  </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
      <FloatingAIChat />
    </View>
  );
}
