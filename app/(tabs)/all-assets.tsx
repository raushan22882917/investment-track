import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ViewStyle,
  TextStyle,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "expo-router";
import { Header } from "@/components/Header";
import { AssetImage } from "@/components/AssetImage";
import { Search, Filter, TrendingUp, TrendingDown, ArrowUpDown, RefreshCw, Plus, Crown } from "lucide-react-native";
import { useAllAssets } from "@/utils/useAllAssets";
import { useMarketData } from "@/utils/useMarketData";
import { useSubscriptionLimits } from "@/utils/useSubscriptionLimits";

interface Asset {
  id: string;
  name: string;
  type: string;
  ticker?: string | null;
  quantity: number;
  invested_amount: number;
  current_value: number | null;
  purchase_date?: string | null;
  sector?: string | null;
  country?: string | null;
  source: "listed" | "non-listed";
  table_name?: string;
}

export default function AllAssetsScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const router = useRouter();
  const { assets, loading, refetch } = useAllAssets(user?.id);
  const { fetchBatchQuotes, loading: marketLoading } = useMarketData();
  const { tier, maxAssets, canAddAsset, getRemainingAssets, getUpgradeMessage } = useSubscriptionLimits();
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "value" | "gain" | "date">("name");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [filterType, setFilterType] = useState<"all" | "listed" | "non-listed">("all");
  const [showFilters, setShowFilters] = useState(false);
  const [livePrices, setLivePrices] = useState<Record<string, number>>({});
  const [refreshing, setRefreshing] = useState(false);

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
  
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetch(), fetchLivePrices()]);
    } finally {
      setRefreshing(false);
    }
  };
  
  const calculateAssetValue = (asset: Asset) => {
    if (asset.source === "listed" && asset.ticker) {
      const livePrice = livePrices[asset.ticker];
      if (livePrice) {
        return livePrice * Number(asset.quantity || 1);
      }
    }
    return Number(asset.current_value || asset.invested_amount || 0);
  };
  
  const filteredAssets = assets.filter((asset) => {
    const matchesSearch = asset.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         (asset.ticker && asset.ticker.toLowerCase().includes(searchQuery.toLowerCase()));
    
    if (filterType === "listed") return asset.source === "listed";
    if (filterType === "non-listed") return asset.source === "non-listed";
    return true;
  });

  const sortedAssets = [...filteredAssets].sort((a, b) => {
    let comparison = 0;
    
    switch (sortBy) {
      case "name":
        comparison = a.name.localeCompare(b.name);
        break;
      case "value":
        const valueA = calculateAssetValue(a);
        const valueB = calculateAssetValue(b);
        comparison = valueA - valueB;
        break;
      case "gain":
        const currentValueA = calculateAssetValue(a);
        const currentValueB = calculateAssetValue(b);
        const gainA = currentValueA - a.invested_amount;
        const gainB = currentValueB - b.invested_amount;
        comparison = gainA - gainB;
        break;
      case "date":
        comparison = new Date(b.purchase_date || 0).getTime() - new Date(a.purchase_date || 0).getTime();
        break;
    }
    
    return sortOrder === "desc" ? -comparison : comparison;
  });

  const handleSort = (field: "name" | "value" | "gain" | "date") => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("desc");
    }
  };

  const handleAssetPress = (asset: Asset) => {
      router.push({
        pathname: "/asset-detail",
        params: {
          id: asset.id,
          table: asset.table_name || "assets",
        },
      });
    };

  const renderAssetItem = (asset: Asset) => {
    const currentValue = calculateAssetValue(asset);
    const investedAmount = Number(asset.invested_amount);
    const gain = currentValue - investedAmount;
    const gainPercent = investedAmount > 0 ? (gain / investedAmount) * 100 : 0;
    const isPositive = gain >= 0;
    const isLivePrice = asset.source === "listed" && asset.ticker && livePrices[asset.ticker];

    return (
      <TouchableOpacity
        key={asset.id}
        style={styles.assetItem}
        onPress={() => handleAssetPress(asset)}
      >
        <View style={styles.assetLeft}>
          {asset.ticker && (
            <AssetImage
              symbol={asset.ticker}
              name={asset.name}
              size={40}
            />
          )}
          <View style={styles.assetInfo}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <Text style={styles.assetName} numberOfLines={1}>{asset.name}</Text>
              {isLivePrice && (
                <View style={{
                  backgroundColor: "#dcfce7",
                  paddingHorizontal: 6,
                  paddingVertical: 3,
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: "#86efac",
                }}>
                  <Text style={{
                    fontSize: 9,
                    fontWeight: "700",
                    color: "#166534",
                    letterSpacing: 0.5,
                  }}>
                    LIVE
                  </Text>
                </View>
              )}
            </View>
            {asset.ticker && (
              <Text style={styles.assetTicker}>
                {asset.ticker}
                {isLivePrice && asset.ticker && (
                  <Text style={{ fontSize: 10, color: "#10b981", fontStyle: "italic" }}>
                    {" "}• ${livePrices[asset.ticker]?.toFixed(2)}
                  </Text>
                )}
              </Text>
            )}
            <View style={styles.assetMeta}>
              <Text style={styles.assetType}>
                {asset.type.replace(/_/g, " ").toUpperCase()}
              </Text>
              <Text style={[
                styles.assetSource,
                { backgroundColor: asset.source === "listed" ? "#dbeafe" : "#fef3c7" }
              ]}>
                <Text style={{
                  color: asset.source === "listed" ? "#1e40af" : "#92400e"
                }}>
                  {asset.source.toUpperCase()}
                </Text>
              </Text>
            </View>
          </View>
        </View>
        <View style={styles.assetRight}>
          <Text style={styles.assetValue}>
            ${currentValue.toFixed(2)}
          </Text>
          <View style={styles.assetGain}>
            {isPositive ? (
              <TrendingUp size={12} color="#10b981" />
            ) : (
              <TrendingDown size={12} color="#ef4444" />
            )}
            <Text
              style={[
                styles.assetGainText,
                { color: isPositive ? "#10b981" : "#ef4444" },
              ]}
            >
              {isPositive ? "+" : ""}{gain.toFixed(2)} ({gainPercent.toFixed(1)}%)
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#f9fafb" }}>
      <Header 
        title="All Assets" 
        showBackButton={true}
        rightAction={
          <TouchableOpacity
            onPress={fetchLivePrices}
            disabled={marketLoading}
            style={{
              padding: 8,
            }}
          >
            {marketLoading ? (
              <ActivityIndicator size="small" color="#10b981" />
            ) : (
              <RefreshCw size={20} color="#10b981" />
            )}
          </TouchableOpacity>
        }
      />
      
      {/* Subscription Limit Banner */}
      <View
        style={{
          backgroundColor: tier === "free" ? "#fef3c7" : tier === "pro" ? "#ede9fe" : "#fef3c7",
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderBottomWidth: 1,
          borderBottomColor: tier === "free" ? "#fde68a" : tier === "pro" ? "#ddd6fe" : "#fde68a",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {tier !== "free" && <Crown size={16} color={tier === "pro" ? "#8b5cf6" : "#f59e0b"} />}
          <Text style={{ fontSize: 13, color: "#111827", fontWeight: "500" }}>
            {assets.length} of {maxAssets === Infinity ? "∞" : maxAssets} assets
          </Text>
          <Text style={{ fontSize: 13, color: "#6b7280" }}>•</Text>
          <Text style={{ fontSize: 13, color: tier === "free" ? "#f59e0b" : tier === "pro" ? "#8b5cf6" : "#f59e0b", fontWeight: "600" }}>
            {tier === "free" && "Free"}
            {tier === "pro" && "Pro"}
            {tier === "lifetime" && "Lifetime"}
          </Text>
        </View>
        {tier === "free" && (
          <TouchableOpacity
            onPress={() => router.push("/(tabs)/profile")}
            style={{
              backgroundColor: "#f59e0b",
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 6,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: "600", color: "#ffffff" }}>
              Upgrade
            </Text>
          </TouchableOpacity>
        )}
        {tier === "pro" && (
          <TouchableOpacity
            onPress={() => {
              Alert.alert(
                "Pro Plan",
                `You can add up to ${maxAssets} assets. Upgrade to Lifetime for unlimited assets!`,
                [
                  { text: "OK", style: "cancel" },
                  { text: "Upgrade", onPress: () => router.push("/(tabs)/profile") }
                ]
              );
            }}
            style={{
              backgroundColor: "#8b5cf6",
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 6,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: "600", color: "#ffffff" }}>
              Go Lifetime
            </Text>
          </TouchableOpacity>
        )}
      </View>
      
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingBottom: insets.bottom + 20,
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Search and Filters */}
        <View style={styles.searchSection}>
          <View style={styles.searchBar}>
            <Search size={20} color="#6b7280" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search assets..."
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            <TouchableOpacity
              style={styles.filterButton}
              onPress={() => setShowFilters(!showFilters)}
            >
              <Filter size={20} color="#6b7280" />
            </TouchableOpacity>
          </View>

          {/* Sort Options */}
          <View style={styles.sortOptions}>
            <TouchableOpacity
              style={[
                styles.sortOption,
                sortBy === "name" && styles.sortOptionActive,
              ]}
              onPress={() => handleSort("name")}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  sortBy === "name" && styles.sortOptionTextActive,
                ]}
              >
                Name
              </Text>
              {sortBy === "name" && (
                <ArrowUpDown size={16} color={sortOrder === "asc" ? "#10b981" : "#6b7280"} />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.sortOption,
                sortBy === "value" && styles.sortOptionActive,
              ]}
              onPress={() => handleSort("value")}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  sortBy === "value" && styles.sortOptionTextActive,
                ]}
              >
                Value
              </Text>
              {sortBy === "value" && (
                <ArrowUpDown size={16} color={sortOrder === "asc" ? "#10b981" : "#6b7280"} />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.sortOption,
                sortBy === "gain" && styles.sortOptionActive,
              ]}
              onPress={() => handleSort("gain")}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  sortBy === "gain" && styles.sortOptionTextActive,
                ]}
              >
                Gain
              </Text>
              {sortBy === "gain" && (
                <ArrowUpDown size={16} color={sortOrder === "asc" ? "#10b981" : "#6b7280"} />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.sortOption,
                sortBy === "date" && styles.sortOptionActive,
              ]}
              onPress={() => handleSort("date")}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  sortBy === "date" && styles.sortOptionTextActive,
                ]}
              >
                Date
              </Text>
              {sortBy === "date" && (
                <ArrowUpDown size={16} color={sortOrder === "asc" ? "#10b981" : "#6b7280"} />
              )}
            </TouchableOpacity>
          </View>

          {/* Filter Options */}
          {showFilters && (
            <View style={styles.filterOptions}>
              <TouchableOpacity
                style={[
                  styles.filterOption,
                  filterType === "all" && styles.filterOptionActive,
                ]}
                onPress={() => setFilterType("all")}
              >
                <Text
                  style={[
                    styles.filterOptionText,
                    filterType === "all" && styles.filterOptionTextActive,
                  ]}
                >
                  All Assets ({assets.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filterOption,
                  filterType === "listed" && styles.filterOptionActive,
                ]}
                onPress={() => setFilterType("listed")}
              >
                <Text
                  style={[
                    styles.filterOptionText,
                    filterType === "listed" && styles.filterOptionTextActive,
                  ]}
                >
                  Listed ({assets.filter(a => a.source === "listed").length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filterOption,
                  filterType === "non-listed" && styles.filterOptionActive,
                ]}
                onPress={() => setFilterType("non-listed")}
              >
                <Text
                  style={[
                    styles.filterOptionText,
                    filterType === "non-listed" && styles.filterOptionTextActive,
                  ]}
                >
                  Non-Listed ({assets.filter(a => a.source === "non-listed").length})
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Assets List */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading assets...</Text>
          </View>
        ) : filteredAssets.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No assets found</Text>
            <Text style={styles.emptySubtext}>
              {searchQuery
                ? "Try adjusting your search terms"
                : "Start by adding your first investment"}
            </Text>
            <TouchableOpacity
              style={styles.addButton}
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
            >
              <Text style={styles.addButtonText}>Add Asset</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.assetsList}>
            {sortedAssets.map(renderAssetItem)}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  searchSection: {
    backgroundColor: "#ffffff",
    margin: 20,
    marginBottom: 16,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  } as ViewStyle,
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f9fafb",
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  } as ViewStyle,
  searchIcon: {
    marginRight: 8,
  } as ViewStyle,
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: "#111827",
    paddingVertical: 8,
  } as TextStyle,
  filterButton: {
    padding: 8,
  } as ViewStyle,
  sortOptions: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
    flexWrap: "wrap",
  } as ViewStyle,
  sortOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#f9fafb",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  } as ViewStyle,
  sortOptionActive: {
    backgroundColor: "#10b981",
    borderColor: "#10b981",
  } as ViewStyle,
  sortOptionText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#6b7280",
  } as TextStyle,
  sortOptionTextActive: {
    color: "#ffffff",
  } as TextStyle,
  filterOptions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
    flexWrap: "wrap",
  } as ViewStyle,
  filterOption: {
    backgroundColor: "#f9fafb",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  } as ViewStyle,
  filterOptionActive: {
    backgroundColor: "#10b981",
    borderColor: "#10b981",
  } as ViewStyle,
  filterOptionText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#6b7280",
  } as TextStyle,
  filterOptionTextActive: {
    color: "#ffffff",
  } as TextStyle,
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 60,
  } as ViewStyle,
  loadingText: {
    fontSize: 16,
    color: "#6b7280",
    fontWeight: "500",
  } as TextStyle,
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 60,
    backgroundColor: "#ffffff",
    marginHorizontal: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  } as ViewStyle,
  emptyText: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
    letterSpacing: -0.3,
  } as TextStyle,
  emptySubtext: {
    fontSize: 15,
    color: "#6b7280",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 22,
  } as TextStyle,
  addButton: {
    backgroundColor: "#10b981",
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
    shadowColor: "#10b981",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  } as ViewStyle,
  addButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#ffffff",
    letterSpacing: 0.5,
  } as TextStyle,
  assetsList: {
    gap: 12,
    marginHorizontal: 20,
  } as ViewStyle,
  assetItem: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  } as ViewStyle,
  assetLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  } as ViewStyle,
  assetInfo: {
    flex: 1,
    marginLeft: 12,
  } as ViewStyle,
  assetName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 2,
    letterSpacing: -0.2,
  } as TextStyle,
  assetTicker: {
    fontSize: 12,
    color: "#6b7280",
    marginBottom: 6,
    fontWeight: "500",
  } as TextStyle,
  assetMeta: {
    flexDirection: "row",
    gap: 6,
    flexWrap: "wrap",
  } as ViewStyle,
  assetType: {
    fontSize: 10,
    fontWeight: "600",
    color: "#6b7280",
    backgroundColor: "#f3f4f6",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: "hidden",
  } as TextStyle,
  assetSource: {
    fontSize: 10,
    fontWeight: "600",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: "hidden",
  } as TextStyle,
  assetRight: {
    alignItems: "flex-end",
  } as ViewStyle,
  assetValue: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 6,
    letterSpacing: -0.3,
  } as TextStyle,
  assetGain: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#f9fafb",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  } as ViewStyle,
  assetGainText: {
    fontSize: 12,
    fontWeight: "600",
  } as TextStyle,
});
