import { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { Header } from "@/components/Header";
import { AssetImage } from "@/components/AssetImage";
import { useMarketData } from "@/utils/useMarketData";
import {
  TrendingUp,
  TrendingDown,
  Calendar,
  DollarSign,
  Globe,
  Briefcase,
  PieChart,
  Activity,
  AlertTriangle,
  Info,
  RefreshCw,
  Shield,
  Target,
  Droplets,
} from "lucide-react-native";

interface AssetDetail {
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

export default function AssetDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const params = useLocalSearchParams();
  const { fetchStockQuote, fetchCompanyProfile, fetchCompanyNews } = useMarketData();

  const [asset, setAsset] = useState<AssetDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [livePrice, setLivePrice] = useState<number | null>(null);
  const [companyInfo, setCompanyInfo] = useState<any>(null);
  const [news, setNews] = useState<any[]>([]);
  const [priceHistory, setPriceHistory] = useState<any[]>([]);

  const assetId = params.id as string;
  const tableName = params.table as string;

  const fetchAssetDetails = async () => {
    if (!assetId || !tableName) return;

    try {
      const { data, error } = await supabase
        .from(tableName)
        .select("*")
        .eq("id", assetId)
        .single();

      if (error) throw error;

      // Normalize the data structure
      const normalizedAsset: AssetDetail = {
        id: data.id,
        name: data.name || data.property_name || data.fund_name || data.instrument_name || data.platform_name || data.startup_name || data.asset_name || data.policy_name,
        type: data.type || tableName.replace("_assets", "").replace("_details", "").replace("_investments", ""),
        ticker: data.ticker,
        quantity: data.quantity || data.units_held || data.ownership_percent || 1,
        invested_amount: data.invested_amount || data.purchase_price || data.principal_amount || data.principal || 0,
        current_value: data.current_value || data.current_estimated_value || data.latest_nav * (data.units_held || 1) || data.sum_assured || 0,
        purchase_date: data.purchase_date || data.start_date || data.investment_date,
        sector: data.sector || data.fund_category || data.category || data.city,
        country: data.country || "India",
        source: tableName === "assets" ? "listed" : "non-listed",
        table_name: tableName,
      };

      setAsset(normalizedAsset);

      // Fetch live data for listed assets
      if (normalizedAsset.ticker && normalizedAsset.source === "listed") {
        const quote = await fetchStockQuote(normalizedAsset.ticker);
        if (quote) {
          setLivePrice(quote.price);
        }

        const profile = await fetchCompanyProfile(normalizedAsset.ticker);
        if (profile) {
          setCompanyInfo(profile);
        }

        const companyNews = await fetchCompanyNews(normalizedAsset.ticker);
        if (companyNews) {
          setNews(companyNews.slice(0, 5));
        }
      }
    } catch (error) {
      console.error("Error fetching asset details:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAssetDetails();
  }, [assetId, tableName]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAssetDetails();
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#f9fafb" }}>
        <ActivityIndicator size="large" color="#10b981" />
      </View>
    );
  }

  if (!asset) {
    return (
      <View style={{ flex: 1, backgroundColor: "#f9fafb" }}>
        <Header title="Asset Not Found" showBackButton={true} />
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 20 }}>
          <Text style={{ fontSize: 16, color: "#6b7280" }}>Asset not found</Text>
        </View>
      </View>
    );
  }

  const currentValue = livePrice ? livePrice * asset.quantity : (asset.current_value || asset.invested_amount);
  const investedAmount = asset.invested_amount;
  const gain = currentValue - investedAmount;
  const gainPercent = investedAmount > 0 ? (gain / investedAmount) * 100 : 0;
  const isPositive = gain >= 0;

  return (
    <View style={{ flex: 1, backgroundColor: "#f9fafb" }}>
      <Header 
        title="Asset Details" 
        showBackButton={true}
        rightAction={
          <TouchableOpacity onPress={onRefresh} style={{ padding: 8 }}>
            <RefreshCw size={20} color="#10b981" />
          </TouchableOpacity>
        }
      />

      <ScrollView
        style={{ flex: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#10b981"]} />}
        contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
      >
        {/* Header Card */}
        <View style={{
          backgroundColor: "#ffffff",
          margin: 20,
          borderRadius: 16,
          padding: 20,
          borderWidth: 1,
          borderColor: "#e5e7eb",
        }}>
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
            {asset.ticker && (
              <AssetImage symbol={asset.ticker} name={asset.name} size={60} />
            )}
            <View style={{ flex: 1, marginLeft: asset.ticker ? 16 : 0 }}>
              <Text style={{ fontSize: 24, fontWeight: "bold", color: "#111827", marginBottom: 4 }}>
                {asset.name}
              </Text>
              {asset.ticker && (
                <Text style={{ fontSize: 14, color: "#6b7280", marginBottom: 4 }}>
                  {asset.ticker}
                  {livePrice && <Text style={{ color: "#10b981", fontStyle: "italic" }}> • LIVE</Text>}
                </Text>
              )}
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{
                  backgroundColor: "#f3f4f6",
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 6,
                }}>
                  <Text style={{ fontSize: 12, color: "#6b7280", textTransform: "uppercase" }}>
                    {asset.type.replace(/_/g, " ")}
                  </Text>
                </View>
                <View style={{
                  backgroundColor: asset.source === "listed" ? "#dbeafe" : "#fef3c7",
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 6,
                }}>
                  <Text style={{
                    fontSize: 12,
                    color: asset.source === "listed" ? "#1e40af" : "#92400e",
                    textTransform: "uppercase",
                  }}>
                    {asset.source}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Current Value */}
          <View style={{ marginBottom: 16 }}>
            <Text style={{ fontSize: 14, color: "#6b7280", marginBottom: 4 }}>Current Value</Text>
            <Text style={{ fontSize: 36, fontWeight: "bold", color: "#111827" }}>
              ${currentValue.toFixed(2)}
            </Text>
            {livePrice && (
              <Text style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>
                Live Price: ${livePrice.toFixed(2)} × {asset.quantity}
              </Text>
            )}
          </View>

          {/* Gain/Loss */}
          <View style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: isPositive ? "#dcfce7" : "#fee2e2",
            padding: 12,
            borderRadius: 8,
          }}>
            {isPositive ? (
              <TrendingUp size={20} color="#10b981" />
            ) : (
              <TrendingDown size={20} color="#ef4444" />
            )}
            <View style={{ marginLeft: 12, flex: 1 }}>
              <Text style={{ fontSize: 12, color: isPositive ? "#166534" : "#991b1b" }}>
                Total Gain/Loss
              </Text>
              <Text style={{
                fontSize: 20,
                fontWeight: "bold",
                color: isPositive ? "#10b981" : "#ef4444",
              }}>
                {isPositive ? "+" : ""}${gain.toFixed(2)} ({gainPercent.toFixed(2)}%)
              </Text>
            </View>
          </View>
        </View>

        {/* Investment Details */}
        <View style={{
          backgroundColor: "#ffffff",
          marginHorizontal: 20,
          marginBottom: 20,
          borderRadius: 12,
          padding: 20,
          borderWidth: 1,
          borderColor: "#e5e7eb",
        }}>
          <Text style={{ fontSize: 18, fontWeight: "bold", color: "#111827", marginBottom: 16 }}>
            Investment Details
          </Text>

          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <DollarSign size={16} color="#6b7280" />
                <Text style={{ fontSize: 14, color: "#6b7280", marginLeft: 8 }}>Invested Amount</Text>
              </View>
              <Text style={{ fontSize: 16, fontWeight: "600", color: "#111827" }}>
                ${investedAmount.toFixed(2)}
              </Text>
            </View>

            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Activity size={16} color="#6b7280" />
                <Text style={{ fontSize: 14, color: "#6b7280", marginLeft: 8 }}>Quantity</Text>
              </View>
              <Text style={{ fontSize: 16, fontWeight: "600", color: "#111827" }}>
                {asset.quantity}
              </Text>
            </View>

            {asset.purchase_date && (
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Calendar size={16} color="#6b7280" />
                  <Text style={{ fontSize: 14, color: "#6b7280", marginLeft: 8 }}>Purchase Date</Text>
                </View>
                <Text style={{ fontSize: 16, fontWeight: "600", color: "#111827" }}>
                  {new Date(asset.purchase_date).toLocaleDateString()}
                </Text>
              </View>
            )}

            {asset.country && (
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Globe size={16} color="#6b7280" />
                  <Text style={{ fontSize: 14, color: "#6b7280", marginLeft: 8 }}>Country</Text>
                </View>
                <Text style={{ fontSize: 16, fontWeight: "600", color: "#111827" }}>
                  {asset.country}
                </Text>
              </View>
            )}

            {asset.sector && (
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Briefcase size={16} color="#6b7280" />
                  <Text style={{ fontSize: 14, color: "#6b7280", marginLeft: 8 }}>Sector</Text>
                </View>
                <Text style={{ fontSize: 16, fontWeight: "600", color: "#111827" }}>
                  {asset.sector}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Company Info (for listed assets) */}
        {companyInfo && (
          <View style={{
            backgroundColor: "#ffffff",
            marginHorizontal: 20,
            marginBottom: 20,
            borderRadius: 12,
            padding: 20,
            borderWidth: 1,
            borderColor: "#e5e7eb",
          }}>
            <Text style={{ fontSize: 18, fontWeight: "bold", color: "#111827", marginBottom: 16 }}>
              Company Information
            </Text>

            <View style={{ gap: 12 }}>
              {companyInfo.industry && (
                <View>
                  <Text style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>Industry</Text>
                  <Text style={{ fontSize: 14, color: "#111827" }}>{companyInfo.industry}</Text>
                </View>
              )}

              {companyInfo.marketCap && (
                <View>
                  <Text style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>Market Cap</Text>
                  <Text style={{ fontSize: 14, color: "#111827" }}>
                    ${(companyInfo.marketCap / 1000000000).toFixed(2)}B
                  </Text>
                </View>
              )}

              {companyInfo.exchange && (
                <View>
                  <Text style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>Exchange</Text>
                  <Text style={{ fontSize: 14, color: "#111827" }}>{companyInfo.exchange}</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Recent News (for listed assets) */}
        {news.length > 0 && (
          <View style={{
            backgroundColor: "#ffffff",
            marginHorizontal: 20,
            marginBottom: 20,
            borderRadius: 12,
            padding: 20,
            borderWidth: 1,
            borderColor: "#e5e7eb",
          }}>
            <Text style={{ fontSize: 18, fontWeight: "bold", color: "#111827", marginBottom: 16 }}>
              Recent News
            </Text>

            {news.map((item, index) => (
              <View
                key={index}
                style={{
                  paddingVertical: 12,
                  borderTopWidth: index > 0 ? 1 : 0,
                  borderTopColor: "#e5e7eb",
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: "600", color: "#111827", marginBottom: 4 }}>
                  {item.headline}
                </Text>
                <Text style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>
                  {item.source} • {new Date(item.datetime * 1000).toLocaleDateString()}
                </Text>
                <Text style={{ fontSize: 13, color: "#6b7280" }} numberOfLines={2}>
                  {item.summary}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Performance Metrics */}
        <View style={{
          backgroundColor: "#ffffff",
          marginHorizontal: 20,
          marginBottom: 20,
          borderRadius: 12,
          padding: 20,
          borderWidth: 1,
          borderColor: "#e5e7eb",
        }}>
          <Text style={{ fontSize: 18, fontWeight: "bold", color: "#111827", marginBottom: 16 }}>
            Performance Metrics
          </Text>

          <View style={{ gap: 16 }}>
            <View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
                <Text style={{ fontSize: 14, color: "#6b7280" }}>Return on Investment</Text>
                <Text style={{
                  fontSize: 16,
                  fontWeight: "600",
                  color: isPositive ? "#10b981" : "#ef4444",
                }}>
                  {gainPercent.toFixed(2)}%
                </Text>
              </View>
              <View style={{
                height: 8,
                backgroundColor: "#e5e7eb",
                borderRadius: 4,
                overflow: "hidden",
              }}>
                <View style={{
                  height: "100%",
                  width: `${Math.min(Math.abs(gainPercent), 100)}%`,
                  backgroundColor: isPositive ? "#10b981" : "#ef4444",
                }} />
              </View>
            </View>

            {asset.purchase_date && (
              <View>
                <Text style={{ fontSize: 14, color: "#6b7280", marginBottom: 4 }}>Holding Period</Text>
                <Text style={{ fontSize: 16, fontWeight: "600", color: "#111827" }}>
                  {Math.floor((Date.now() - new Date(asset.purchase_date).getTime()) / (1000 * 60 * 60 * 24))} days
                </Text>
              </View>
            )}

            <View>
              <Text style={{ fontSize: 14, color: "#6b7280", marginBottom: 4 }}>Average Cost</Text>
              <Text style={{ fontSize: 16, fontWeight: "600", color: "#111827" }}>
                ${(investedAmount / asset.quantity).toFixed(2)}
              </Text>
            </View>
          </View>
        </View>

        {/* Risk Analysis for this Asset */}
        <View style={{
          backgroundColor: "#ffffff",
          marginHorizontal: 20,
          marginBottom: 20,
          borderRadius: 12,
          padding: 20,
          borderWidth: 1,
          borderColor: "#e5e7eb",
        }}>
          <Text style={{ fontSize: 18, fontWeight: "bold", color: "#111827", marginBottom: 16 }}>
            Risk Analysis
          </Text>

          <View style={{ gap: 16 }}>
            {/* Asset Type Risk Profile */}
            <View style={{
              backgroundColor: "#f8fafc",
              borderRadius: 8,
              padding: 12,
            }}>
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
                <Shield size={16} color="#6b7280" />
                <Text style={{ fontSize: 14, fontWeight: "600", color: "#111827", marginLeft: 8 }}>
                  Asset Type Risk
                </Text>
              </View>
              <Text style={{ fontSize: 13, color: "#6b7280", lineHeight: 20 }}>
                {asset.type === "stocks" || asset.type === "Stocks" ? 
                  "High volatility, high liquidity. Suitable for long-term growth." :
                 asset.type === "crypto" || asset.type === "Crypto" ?
                  "Very high volatility, high liquidity. High risk, high reward." :
                 asset.type === "gold" || asset.type === "Gold" ?
                  "Moderate volatility, high liquidity. Good hedge against inflation." :
                 asset.type === "real_estate" ?
                  "Low volatility, low liquidity. Long-term wealth preservation." :
                 asset.type === "fixed_income" ?
                  "Very low volatility, moderate liquidity. Stable income generation." :
                 asset.type === "mutual_funds" ?
                  "Moderate volatility, high liquidity. Professionally managed diversification." :
                  "Moderate risk profile. Review specific asset characteristics."}
              </Text>
            </View>

            {/* Volatility Indicator */}
            <View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Activity size={16} color="#6b7280" />
                  <Text style={{ fontSize: 14, color: "#6b7280", marginLeft: 8 }}>Volatility</Text>
                </View>
                <Text style={{ fontSize: 14, fontWeight: "600", color: "#111827" }}>
                  {asset.type === "stocks" || asset.type === "Stocks" ? "High" :
                   asset.type === "crypto" || asset.type === "Crypto" ? "Very High" :
                   asset.type === "gold" || asset.type === "Gold" ? "Moderate" :
                   asset.type === "real_estate" ? "Low" :
                   asset.type === "fixed_income" ? "Very Low" :
                   "Moderate"}
                </Text>
              </View>
              <View style={{
                height: 8,
                backgroundColor: "#e5e7eb",
                borderRadius: 4,
                overflow: "hidden",
              }}>
                <View style={{
                  height: "100%",
                  width: asset.type === "stocks" || asset.type === "Stocks" ? "80%" :
                         asset.type === "crypto" || asset.type === "Crypto" ? "100%" :
                         asset.type === "gold" || asset.type === "Gold" ? "40%" :
                         asset.type === "real_estate" ? "30%" :
                         asset.type === "fixed_income" ? "10%" : "50%",
                  backgroundColor: asset.type === "crypto" || asset.type === "Crypto" ? "#ef4444" :
                                   asset.type === "stocks" || asset.type === "Stocks" ? "#f59e0b" :
                                   asset.type === "fixed_income" ? "#10b981" : "#3b82f6",
                }} />
              </View>
            </View>

            {/* Liquidity Indicator */}
            <View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Droplets size={16} color="#6b7280" />
                  <Text style={{ fontSize: 14, color: "#6b7280", marginLeft: 8 }}>Liquidity</Text>
                </View>
                <Text style={{ fontSize: 14, fontWeight: "600", color: "#111827" }}>
                  {asset.source === "listed" ? "High" :
                   asset.type === "real_estate" ? "Low" :
                   asset.type === "fixed_income" ? "Moderate" :
                   "Moderate"}
                </Text>
              </View>
              <View style={{
                height: 8,
                backgroundColor: "#e5e7eb",
                borderRadius: 4,
                overflow: "hidden",
              }}>
                <View style={{
                  height: "100%",
                  width: asset.source === "listed" ? "90%" :
                         asset.type === "real_estate" ? "15%" :
                         asset.type === "fixed_income" ? "50%" : "60%",
                  backgroundColor: asset.source === "listed" ? "#10b981" :
                                   asset.type === "real_estate" ? "#ef4444" : "#3b82f6",
                }} />
              </View>
            </View>

            {/* Geographic Risk */}
            {asset.country && (
              <View style={{
                backgroundColor: "#fffbeb",
                borderRadius: 8,
                padding: 12,
                borderLeftWidth: 4,
                borderLeftColor: "#f59e0b",
              }}>
                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
                  <Globe size={16} color="#92400e" />
                  <Text style={{ fontSize: 14, fontWeight: "600", color: "#92400e", marginLeft: 8 }}>
                    Geographic Concentration
                  </Text>
                </View>
                <Text style={{ fontSize: 13, color: "#92400e", lineHeight: 20 }}>
                  This asset is exposed to {asset.country}'s economic and political conditions.
                </Text>
              </View>
            )}

            {/* Sector Risk */}
            {asset.sector && (
              <View style={{
                backgroundColor: "#dbeafe",
                borderRadius: 8,
                padding: 12,
                borderLeftWidth: 4,
                borderLeftColor: "#3b82f6",
              }}>
                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
                  <Briefcase size={16} color="#1e40af" />
                  <Text style={{ fontSize: 14, fontWeight: "600", color: "#1e40af", marginLeft: 8 }}>
                    Sector Exposure
                  </Text>
                </View>
                <Text style={{ fontSize: 13, color: "#1e40af", lineHeight: 20 }}>
                  Concentrated in {asset.sector}. Sector-specific events may impact performance.
                </Text>
              </View>
            )}

            {/* Investment Recommendation */}
            <View style={{
              backgroundColor: "#f0fdf4",
              borderRadius: 8,
              padding: 12,
              borderLeftWidth: 4,
              borderLeftColor: "#10b981",
            }}>
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
                <Target size={16} color="#166534" />
                <Text style={{ fontSize: 14, fontWeight: "600", color: "#166534", marginLeft: 8 }}>
                  Portfolio Fit
                </Text>
              </View>
              <Text style={{ fontSize: 13, color: "#166534", lineHeight: 20 }}>
                {gainPercent > 20 ? 
                  "Strong performer. Consider taking partial profits or rebalancing." :
                 gainPercent > 0 ?
                  "Positive returns. Monitor regularly and hold for long-term growth." :
                 gainPercent > -10 ?
                  "Minor loss. Review fundamentals before making decisions." :
                  "Significant loss. Consider reviewing investment thesis and risk tolerance."}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
