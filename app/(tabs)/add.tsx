import { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";
import KeyboardAvoidingAnimatedView from "@/components/KeyboardAvoidingAnimatedView";
import { useMarketData } from "@/utils/useMarketData";
import { useGoldPrice } from "@/utils/useGoldPrice";
import { Search, X, Crown } from "lucide-react-native";
import { Header } from "@/components/Header";
import { useSubscriptionLimits } from "@/utils/useSubscriptionLimits";
import { useAllAssets } from "@/utils/useAllAssets";

export default function AddInvestmentScreen() {
  const insets = useSafeAreaInsets();
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(false);
  const { fetchStockQuote, searchSymbol, loading: marketDataLoading } = useMarketData();
  const { goldPrice, loading: goldPriceLoading, fetchGoldPrice, triggerScrape } = useGoldPrice();
  const { tier, maxAssets, canAddAsset, getRemainingAssets, getUpgradeMessage } = useSubscriptionLimits();
  const { assets } = useAllAssets(user?.id);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showSearch, setShowSearch] = useState(false);
  const [activeTab, setActiveTab] = useState<"listed" | "non-listed">("listed");

  const [formData, setFormData] = useState({
    type: "",
    name: "",
    ticker: "",
    quantity: "",
    investedAmount: "",
    currentValue: "",
    purchaseDate: new Date().toISOString().split("T")[0],
    sector: "",
    country: "",
    notes: "",
  });

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/(auth)/login');
    }
  }, [authLoading, user]);

  // Update current value when gold price is available and gold is selected
  useEffect(() => {
    if (goldPrice && formData.type === "gold" && !formData.currentValue) {
      setFormData(prev => ({
        ...prev,
        currentValue: goldPrice.price_usd.toString()
      }));
    }
  }, [goldPrice, formData.type, formData.currentValue]);

  const assetTypes = [
    "stocks",
    "crypto",
    "forex",
    "gold",
    "silver",
    "platinum",
    "palladium",
    "other",
  ];

  const nonListedAssetTypes = [
    "real_estate",
    "mutual_funds",
    "fixed_income",
    "p2p_lending",
    "startup_investment",
    "alternative_investment",
    "insurance",
  ];

  useEffect(() => {
    // No need to fetch data, we have static asset types
  }, [user]);

  useEffect(() => {
    // Search for symbols from Supabase when query changes
    const delaySearch = setTimeout(async () => {
      if (searchQuery.length >= 2) {
        await searchSymbolsFromSupabase(searchQuery);
      } else {
        setSearchResults([]);
      }
    }, 200); // Reduced debounce time for faster response

    return () => clearTimeout(delaySearch);
  }, [searchQuery]);

  const searchSymbolsFromSupabase = async (query: string) => {
    if (!query || query.length < 2) return;

    try {
      let results: any[] = [];
      const upperQuery = query.toUpperCase();

      // Determine which table to search based on asset type
      if (formData.type === "stocks" || formData.type === "mutual_funds" || !formData.type) {
        // Search stock symbols with better matching
        const { data: stockData } = await supabase
          .from("stock_symbols")
          .select("symbol, description, type")
          .or(`symbol.ilike.%${query}%,description.ilike.%${query}%`)
          .limit(20);

        if (stockData) {
          // Sort results by relevance: exact symbol match first, then starts with, then contains
          results = stockData
            .map(item => ({
              symbol: item.symbol,
              description: item.description,
              type: item.type,
              relevance: calculateRelevance(item.symbol, item.description, query)
            }))
            .sort((a, b) => b.relevance - a.relevance);
        }
      } else if (formData.type === "crypto") {
        // Search crypto symbols with better matching
        const { data: cryptoData } = await supabase
          .from("crypto_symbols")
          .select("symbol, description, display_symbol")
          .or(`symbol.ilike.%${query}%,description.ilike.%${query}%,display_symbol.ilike.%${query}%`)
          .limit(20);

        if (cryptoData) {
          results = cryptoData
            .map(item => ({
              symbol: item.symbol,
              description: item.description || item.display_symbol,
              type: "Crypto",
              relevance: calculateRelevance(item.symbol, item.description || item.display_symbol, query)
            }))
            .sort((a, b) => b.relevance - a.relevance);
        }
      } else if (formData.type === "forex") {
        // Search forex symbols with better matching
        const { data: forexData } = await supabase
          .from("forex_symbols")
          .select("symbol, description, display_symbol")
          .or(`symbol.ilike.%${query}%,description.ilike.%${query}%,display_symbol.ilike.%${query}%`)
          .limit(20);

        if (forexData) {
          results = forexData
            .map(item => ({
              symbol: item.symbol,
              description: item.description || item.display_symbol,
              type: "Forex",
              relevance: calculateRelevance(item.symbol, item.description || item.display_symbol, query)
            }))
            .sort((a, b) => b.relevance - a.relevance);
        }
      }

      setSearchResults(results);
    } catch (error) {
      console.error("Error searching symbols:", error);
      setSearchResults([]);
    }
  };

  // Calculate relevance score for search results
  const calculateRelevance = (symbol: string, description: string, query: string): number => {
    const upperSymbol = symbol.toUpperCase();
    const upperDescription = description.toUpperCase();
    const upperQuery = query.toUpperCase();
    
    let score = 0;
    
    // Exact symbol match gets highest score
    if (upperSymbol === upperQuery) {
      score += 100;
    }
    // Symbol starts with query
    else if (upperSymbol.startsWith(upperQuery)) {
      score += 80;
    }
    // Symbol contains query
    else if (upperSymbol.includes(upperQuery)) {
      score += 60;
    }
    
    // Description starts with query
    if (upperDescription.startsWith(upperQuery)) {
      score += 40;
    }
    // Description contains query
    else if (upperDescription.includes(upperQuery)) {
      score += 20;
    }
    
    // Bonus for shorter symbols (prefer exact matches)
    if (upperSymbol.length <= 4 && upperSymbol.includes(upperQuery)) {
      score += 10;
    }
    
    return score;
  };

  // Function to highlight matching text
  const highlightMatch = (text: string, query: string): string => {
    if (!query) return text;
    
    const regex = new RegExp(`(${query})`, 'gi');
    return text.replace(regex, '🔥$1🔥');
  };

  // Render highlighted text
  const renderHighlightedText = (text: string, query: string, baseStyle: any) => {
    if (!query) {
      return <Text style={baseStyle}>{text}</Text>;
    }
    
    const parts = text.split(new RegExp(`(${query})`, 'gi'));
    
    return (
      <Text style={baseStyle}>
        {parts.map((part, index) => {
          const isMatch = part.toLowerCase() === query.toLowerCase();
          return (
            <Text
              key={index}
              style={[
                baseStyle,
                isMatch && {
                  backgroundColor: "#fef3c7",
                  color: "#92400e",
                  fontWeight: "700"
                }
              ]}
            >
              {part}
            </Text>
          );
        })}
      </Text>
    );
  };

  const handleSelectSymbol = async (symbol: string, description: string) => {
    setFormData({
      ...formData,
      ticker: symbol,
      name: description || symbol,
    });
    setShowSearch(false);
    setSearchQuery("");
    setSearchResults([]);

    // Fetch current price from market data edge function
    if (formData.type === "stocks" || formData.type === "mutual_funds") {
      const quote = await fetchStockQuote(symbol);
      if (quote) {
        setFormData((prev) => ({
          ...prev,
          currentValue: quote.price.toString(),
        }));
      }
    }
  };

  const handleSubmit = async () => {
    if (
      !formData.name ||
      !formData.quantity ||
      !formData.investedAmount ||
      !formData.type
    ) {
      Alert.alert("Missing Fields", "Please fill in all required fields");
      return;
    }

    if (!user) {
      Alert.alert("Not Logged In", "You must be logged in to add assets");
      return;
    }

    // Check subscription limits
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

    setLoading(true);
    try {
      if (activeTab === "listed") {
        // Save to assets table (listed assets)
        const { error } = await supabase.from("assets").insert([
          {
            user_id: user.id,
            type: formData.type,
            name: formData.name,
            ticker: formData.ticker || null,
            quantity: parseFloat(formData.quantity),
            invested_amount: parseFloat(formData.investedAmount),
            current_value: null, // Not collected in simplified form
            purchase_date: formData.purchaseDate,
            sector: null, // Not collected in simplified form
            country: null, // Not collected in simplified form
          },
        ]);

        if (error) throw error;
      } else {
        // Save to appropriate non-listed table
        let tableName = "";
        let data: any = {
          user_id: user.id,
        };

        switch (formData.type) {
          case "real_estate":
            tableName = "real_estate_assets";
            data = {
              ...data,
              property_name: formData.name,
              purchase_price: parseFloat(formData.investedAmount),
              purchase_date: formData.purchaseDate,
              current_estimated_value: formData.currentValue
                ? parseFloat(formData.currentValue)
                : null,
              city: formData.sector || null,
              country: formData.country || null,
            };
            break;
          case "mutual_funds":
            tableName = "mutual_fund_assets";
            data = {
              ...data,
              fund_name: formData.name,
              invested_amount: parseFloat(formData.investedAmount),
              units_held: parseFloat(formData.quantity),
              purchase_date: formData.purchaseDate,
              latest_nav: formData.currentValue
                ? parseFloat(formData.currentValue)
                : 0,
            };
            break;
          case "fixed_income":
            tableName = "fixed_income_details";
            data = {
              ...data,
              instrument_name: formData.name,
              principal_amount: parseFloat(formData.investedAmount),
              start_date: formData.purchaseDate,
            };
            break;
          case "p2p_lending":
            tableName = "p2p_lending_assets";
            data = {
              ...data,
              platform_name: formData.name,
              principal: parseFloat(formData.investedAmount),
              start_date: formData.purchaseDate,
            };
            break;
          case "startup_investment":
            tableName = "startup_investments";
            data = {
              ...data,
              startup_name: formData.name,
              invested_amount: parseFloat(formData.investedAmount),
              investment_date: formData.purchaseDate,
            };
            break;
          case "alternative_investment":
            tableName = "alternative_investments";
            data = {
              ...data,
              asset_name: formData.name,
              purchase_price: parseFloat(formData.investedAmount),
              purchase_date: formData.purchaseDate,
              estimated_current_value: formData.currentValue
                ? parseFloat(formData.currentValue)
                : null,
            };
            break;
          case "insurance":
            tableName = "insurance_assets";
            data = {
              ...data,
              policy_name: formData.name,
              premium_amount: parseFloat(formData.investedAmount),
              start_date: formData.purchaseDate,
            };
            break;
          default:
            throw new Error("Invalid asset type");
        }

        const { error } = await supabase.from(tableName).insert([data]);
        if (error) throw error;
      }

      alert("Asset added successfully!");
      router.push("/(tabs)");
    } catch (error: any) {
      console.error("Error adding asset:", error);
      alert(error.message || "Failed to add asset");
    } finally {
      setLoading(false);
    }
  };

  // Show loading while checking auth
  if (authLoading) {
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

  // Don't render if not authenticated (will redirect)
  if (!user) {
    return null;
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#f9fafb" }}>
      <Header title="Add Investment" showBackButton={true} />
      
      {/* Subscription Limit Banner */}
      <View
        style={{
          backgroundColor: tier === "free" ? "#fef3c7" : tier === "pro" ? "#ede9fe" : "#fef3c7",
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderBottomWidth: 1,
          borderBottomColor: tier === "free" ? "#fde68a" : tier === "pro" ? "#ddd6fe" : "#fde68a",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
            {tier !== "free" && <Crown size={16} color={tier === "pro" ? "#8b5cf6" : "#f59e0b"} />}
            <Text style={{ fontSize: 13, color: "#111827", fontWeight: "500" }}>
              {assets.length} of {maxAssets === Infinity ? "∞" : maxAssets} assets used
            </Text>
            <Text style={{ fontSize: 13, color: "#6b7280" }}>•</Text>
            <Text style={{ fontSize: 13, color: tier === "free" ? "#f59e0b" : tier === "pro" ? "#8b5cf6" : "#f59e0b", fontWeight: "600" }}>
              {tier === "free" && "Free Plan"}
              {tier === "pro" && "Pro Plan"}
              {tier === "lifetime" && "Lifetime"}
            </Text>
          </View>
          {tier === "free" && getRemainingAssets(assets.length) <= 1 && (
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
        </View>
        {getRemainingAssets(assets.length) <= 1 && getRemainingAssets(assets.length) > 0 && (
          <Text style={{ fontSize: 11, color: "#92400e", marginTop: 4 }}>
            {getRemainingAssets(assets.length)} slot remaining
          </Text>
        )}
      </View>
      
      <KeyboardAvoidingAnimatedView>
        {/* Tab Selection */}
        <View
          style={{
            backgroundColor: "#ffffff",
            paddingHorizontal: 20,
            paddingVertical: 16,
            borderBottomWidth: 1,
            borderBottomColor: "#e5e7eb",
          }}
        >
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TouchableOpacity
              onPress={() => setActiveTab("listed")}
              style={{
                flex: 1,
                paddingVertical: 10,
                borderRadius: 8,
                backgroundColor: activeTab === "listed" ? "#10b981" : "#f3f4f6",
              }}
            >
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "600",
                  color: activeTab === "listed" ? "#ffffff" : "#6b7280",
                  textAlign: "center",
                }}
              >
                Listed Assets
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setActiveTab("non-listed")}
              style={{
                flex: 1,
                paddingVertical: 10,
                borderRadius: 8,
                backgroundColor: activeTab === "non-listed" ? "#10b981" : "#f3f4f6",
              }}
            >
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "600",
                  color: activeTab === "non-listed" ? "#ffffff" : "#6b7280",
                  textAlign: "center",
                }}
              >
                Non-Listed Assets
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Main Content */}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            padding: 20,
            paddingBottom: 100, // Extra padding for button
          }}
        >
            {/* Asset Type */}
            <View style={{ marginBottom: 20 }}>
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "600",
                  color: "#111827",
                  marginBottom: 8,
                }}
              >
                Asset Type *
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {(activeTab === "listed" ? assetTypes : nonListedAssetTypes).map((type) => (
                  <TouchableOpacity
                    key={type}
                    onPress={() => {
                      const updatedFormData = { ...formData, type: type };
                      
                      // Auto-fill name and ticker for precious metals
                      if (type === "gold") {
                        updatedFormData.name = "Gold";
                        updatedFormData.ticker = "XAU";
                        
                        // Fetch current gold price and set as current value
                        if (goldPrice) {
                          updatedFormData.currentValue = goldPrice.price_usd.toString();
                        } else {
                          // Trigger scrape to get latest price
                          triggerScrape();
                        }
                      } else if (type === "silver") {
                        updatedFormData.name = "Silver";
                        updatedFormData.ticker = "XAG";
                      } else if (type === "platinum") {
                        updatedFormData.name = "Platinum";
                        updatedFormData.ticker = "XPT";
                      } else if (type === "palladium") {
                        updatedFormData.name = "Palladium";
                        updatedFormData.ticker = "XPD";
                      }
                      
                      setFormData(updatedFormData);
                      // Clear search when changing asset type
                      setSearchQuery("");
                      setSearchResults([]);
                      setShowSearch(false);
                    }}
                    style={{
                      paddingHorizontal: 16,
                      paddingVertical: 10,
                      borderRadius: 8,
                      borderWidth: 2,
                      borderColor:
                        formData.type === type
                          ? "#10b981"
                          : "#e5e7eb",
                      backgroundColor:
                        formData.type === type
                          ? "#d1fae5"
                          : "#ffffff",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "600",
                        color:
                          formData.type === type
                            ? "#10b981"
                            : "#6b7280",
                      }}
                    >
                      {type.replace(/_/g, " ").toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Current Gold Price Display - Only show when gold is selected */}
            {formData.type === "gold" && (
              <View style={{ marginBottom: 16 }}>
                <View
                  style={{
                    backgroundColor: "#f0f9ff",
                    borderWidth: 1,
                    borderColor: "#0ea5e9",
                    borderRadius: 8,
                    padding: 12,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                    <View>
                      <Text style={{ fontSize: 12, color: "#0369a1", marginBottom: 2 }}>
                        Current Gold Price (per ounce)
                      </Text>
                      <Text style={{ fontSize: 18, fontWeight: "600", color: "#0c4a6e" }}>
                        {goldPriceLoading ? (
                          "Loading..."
                        ) : goldPrice ? (
                          `$${goldPrice.price_usd.toLocaleString()}`
                        ) : (
                          "No data available"
                        )}
                      </Text>
                      {goldPrice && (
                        <Text style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                          Updated: {new Date(goldPrice.fetched_at).toLocaleString()}
                        </Text>
                      )}
                    </View>
                  </View>
                </View>
              </View>
            )}

          {/* Asset Name - Dynamic label based on asset type */}
          <View style={{ marginBottom: 16 }}>
            <Text
              style={{
                fontSize: 14,
                fontWeight: "600",
                color: "#111827",
                marginBottom: 8,
              }}
            >
              {activeTab === "non-listed" 
                ? formData.type === "real_estate" ? "Property Name *"
                : formData.type === "mutual_funds" ? "Fund Name *"
                : formData.type === "fixed_income" ? "Instrument Name *"
                : formData.type === "p2p_lending" ? "Platform Name *"
                : formData.type === "startup_investment" ? "Startup Name *"
                : formData.type === "alternative_investment" ? "Investment Name *"
                : formData.type === "insurance" ? "Policy Name *"
                : "Asset Name *"
                : "Asset Name *"
              }
            </Text>
            <TextInput
              value={formData.name}
              onChangeText={(text) =>
                setFormData({ ...formData, name: text })
              }
              placeholder={
                activeTab === "non-listed"
                  ? formData.type === "real_estate" ? "e.g., Downtown Apartment"
                  : formData.type === "mutual_funds" ? "e.g., Vanguard 500 Index"
                  : formData.type === "fixed_income" ? "e.g., 10-Year Treasury Bond"
                  : formData.type === "p2p_lending" ? "e.g., LendingClub"
                  : formData.type === "startup_investment" ? "e.g., TechStartup Inc."
                  : formData.type === "alternative_investment" ? "e.g., Art Collection"
                  : formData.type === "insurance" ? "e.g., Life Insurance Policy"
                  : "e.g., Investment Name"
                  : "e.g., Apple Inc."
              }
              style={{
                borderWidth: 1,
                borderColor: "#d1d5db",
                borderRadius: 8,
                padding: 12,
                fontSize: 16,
                backgroundColor: "#ffffff",
              }}
            />
          </View>

          {/* Ticker Symbol - Only show for listed assets */}
          {activeTab === "listed" && (
            <View style={{ marginBottom: 16 }}>
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "600",
                  color: "#111827",
                  marginBottom: 8,
                }}
              >
                Ticker Symbol (Optional)
              </Text>
              <View style={{ position: "relative" }}>
                <TextInput
                  value={formData.ticker}
                  onChangeText={(text) => {
                    setFormData({ ...formData, ticker: text });
                    setSearchQuery(text);
                    setShowSearch(text.length > 0);
                  }}
                  placeholder="e.g., AAPL"
                  style={{
                    borderWidth: 1,
                    borderColor: "#d1d5db",
                    borderRadius: 8,
                    padding: 12,
                    fontSize: 16,
                    backgroundColor: "#ffffff",
                    paddingRight: 40,
                  }}
                />
                {formData.ticker && (
                  <TouchableOpacity
                    onPress={() => {
                      setFormData({ ...formData, ticker: "" });
                      setSearchQuery("");
                      setShowSearch(false);
                      setSearchResults([]);
                    }}
                    style={{
                      position: "absolute",
                      right: 12,
                      top: 12,
                      padding: 4,
                      borderRadius: 6,
                      backgroundColor: "#f3f4f6",
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <X size={18} color="#6b7280" />
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => setShowSearch(!showSearch)}
                  style={{
                    position: "absolute",
                    right: formData.ticker ? 40 : 12,
                    top: 12,
                  }}
                >
                  <Search size={20} color="#10b981" />
                </TouchableOpacity>
              </View>

              {/* Search Results */}
              {showSearch && searchResults.length > 0 && (
                <View
                  style={{
                    marginTop: 8,
                    backgroundColor: "#ffffff",
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: "#d1d5db",
                    maxHeight: 300,
                  }}
                >
                  {searchResults.map((item, index) => (
                    <TouchableOpacity
                      key={`${item.symbol}-${index}`}
                      onPress={() => handleSelectSymbol(item.symbol, item.description)}
                      style={{
                        padding: 12,
                        borderBottomWidth: 1,
                        borderBottomColor: "#f3f4f6",
                      }}
                    >
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                        <View style={{ flex: 1 }}>
                          {renderHighlightedText(
                            item.symbol,
                            searchQuery,
                            {
                              fontSize: 16,
                              fontWeight: "600",
                              color: "#111827",
                            }
                          )}
                          {renderHighlightedText(
                            item.description,
                            searchQuery,
                            {
                              fontSize: 14,
                              color: "#6b7280",
                              marginTop: 2,
                            }
                          )}
                        </View>
                        {item.type && (
                          <View
                            style={{
                              backgroundColor: "#f3f4f6",
                              paddingHorizontal: 8,
                              paddingVertical: 4,
                              borderRadius: 4,
                              marginLeft: 8,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 11,
                                fontWeight: "600",
                                color: "#6b7280",
                              }}
                            >
                              {item.type}
                            </Text>
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {showSearch && searchQuery.length >= 2 && searchResults.length === 0 && (
                <View
                  style={{
                    marginTop: 8,
                    padding: 16,
                    backgroundColor: "#f9fafb",
                    borderRadius: 8,
                    alignItems: "center",
                  }}
                >
                  <Text style={{ fontSize: 14, color: "#6b7280" }}>
                    No symbols found for "{searchQuery}"
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Quantity - Dynamic label based on asset type */}
          <View style={{ marginBottom: 16 }}>
            <Text
              style={{
                fontSize: 14,
                fontWeight: "600",
                color: "#111827",
                marginBottom: 8,
              }}
            >
              {activeTab === "non-listed"
                ? formData.type === "real_estate" ? "Property Size (sq ft) *"
                : formData.type === "mutual_funds" ? "Number of Units *"
                : formData.type === "fixed_income" ? "Number of Bonds *"
                : formData.type === "p2p_lending" ? "Number of Loans *"
                : formData.type === "startup_investment" ? "Equity Percentage *"
                : formData.type === "alternative_investment" ? "Quantity *"
                : formData.type === "insurance" ? "Coverage Amount *"
                : "Quantity *"
                : "Quantity *"
              }
            </Text>
            <TextInput
              value={formData.quantity}
              onChangeText={(text) =>
                setFormData({ ...formData, quantity: text })
              }
              placeholder={
                activeTab === "non-listed"
                  ? formData.type === "real_estate" ? "e.g., 1200"
                  : formData.type === "mutual_funds" ? "e.g., 100"
                  : formData.type === "fixed_income" ? "e.g., 10"
                  : formData.type === "p2p_lending" ? "e.g., 5"
                  : formData.type === "startup_investment" ? "e.g., 5.5"
                  : formData.type === "alternative_investment" ? "e.g., 1"
                  : formData.type === "insurance" ? "e.g., 500000"
                  : "e.g., 10"
                  : "e.g., 10"
              }
              keyboardType="decimal-pad"
              style={{
                borderWidth: 1,
                borderColor: "#d1d5db",
                borderRadius: 8,
                padding: 12,
                fontSize: 16,
                backgroundColor: "#ffffff",
              }}
            />
          </View>

          {/* Invested Amount - Dynamic label based on asset type */}
          <View style={{ marginBottom: 16 }}>
            <Text
              style={{
                fontSize: 14,
                fontWeight: "600",
                color: "#111827",
                marginBottom: 8,
              }}
            >
              {activeTab === "non-listed"
                ? formData.type === "real_estate" ? "Purchase Price *"
                : formData.type === "mutual_funds" ? "Total Investment Amount *"
                : formData.type === "fixed_income" ? "Principal Amount *"
                : formData.type === "p2p_lending" ? "Total Lent Amount *"
                : formData.type === "startup_investment" ? "Investment Amount *"
                : formData.type === "alternative_investment" ? "Purchase Price *"
                : formData.type === "insurance" ? "Premium Amount *"
                : "Total Invested Amount *"
                : "Total Invested Amount *"
              }
            </Text>
            <TextInput
              value={formData.investedAmount}
              onChangeText={(text) =>
                setFormData({ ...formData, investedAmount: text })
              }
              placeholder={
                activeTab === "non-listed"
                  ? formData.type === "real_estate" ? "e.g., 250000.00"
                  : formData.type === "mutual_funds" ? "e.g., 10000.00"
                  : formData.type === "fixed_income" ? "e.g., 50000.00"
                  : formData.type === "p2p_lending" ? "e.g., 5000.00"
                  : formData.type === "startup_investment" ? "e.g., 25000.00"
                  : formData.type === "alternative_investment" ? "e.g., 15000.00"
                  : formData.type === "insurance" ? "e.g., 1200.00"
                  : "e.g., 1500.00"
                  : "e.g., 1500.00"
              }
              keyboardType="decimal-pad"
              style={{
                borderWidth: 1,
                borderColor: "#d1d5db",
                borderRadius: 8,
                padding: 12,
                fontSize: 16,
                backgroundColor: "#ffffff",
              }}
            />
          </View>

          {/* Current Value - Only show for non-listed assets with dynamic label */}
          {activeTab === "non-listed" && (
            <View style={{ marginBottom: 16 }}>
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "600",
                  color: "#111827",
                  marginBottom: 8,
                }}
              >
                {formData.type === "real_estate" ? "Current Market Value (Optional)"
                  : formData.type === "mutual_funds" ? "Current NAV (Optional)"
                  : formData.type === "fixed_income" ? "Current Market Value (Optional)"
                  : formData.type === "p2p_lending" ? "Outstanding Amount (Optional)"
                  : formData.type === "startup_investment" ? "Current Valuation (Optional)"
                  : formData.type === "alternative_investment" ? "Current Estimated Value (Optional)"
                  : formData.type === "insurance" ? "Maturity Value (Optional)"
                  : "Current Value (Optional)"
                }
              </Text>
              <TextInput
                value={formData.currentValue}
                onChangeText={(text) =>
                  setFormData({ ...formData, currentValue: text })
                }
                placeholder={
                  formData.type === "real_estate" ? "e.g., 275000.00"
                    : formData.type === "mutual_funds" ? "e.g., 12500.00"
                    : formData.type === "fixed_income" ? "e.g., 52000.00"
                    : formData.type === "p2p_lending" ? "e.g., 4500.00"
                    : formData.type === "startup_investment" ? "e.g., 50000.00"
                    : formData.type === "alternative_investment" ? "e.g., 18000.00"
                    : formData.type === "insurance" ? "e.g., 100000.00"
                    : "e.g., 1750.00"
                }
                keyboardType="decimal-pad"
                style={{
                  borderWidth: 1,
                  borderColor: "#d1d5db",
                  borderRadius: 8,
                  padding: 12,
                  fontSize: 16,
                  backgroundColor: "#ffffff",
                }}
              />
            </View>
          )}

          {/* Sector/Location - Only show for non-listed assets with dynamic label */}
          {activeTab === "non-listed" && (
            <View style={{ marginBottom: 16 }}>
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "600",
                  color: "#111827",
                  marginBottom: 8,
                }}
              >
                {formData.type === "real_estate" ? "City/Location (Optional)"
                  : formData.type === "mutual_funds" ? "Fund Category (Optional)"
                  : formData.type === "fixed_income" ? "Issuer Name (Optional)"
                  : formData.type === "p2p_lending" ? "Risk Category (Optional)"
                  : formData.type === "startup_investment" ? "Industry Sector (Optional)"
                  : formData.type === "alternative_investment" ? "Asset Category (Optional)"
                  : formData.type === "insurance" ? "Insurance Type (Optional)"
                  : "Sector (Optional)"
                }
              </Text>
              <TextInput
                value={formData.sector}
                onChangeText={(text) =>
                  setFormData({ ...formData, sector: text })
                }
                placeholder={
                  formData.type === "real_estate" ? "e.g., New York"
                    : formData.type === "mutual_funds" ? "e.g., Large Cap Equity"
                    : formData.type === "fixed_income" ? "e.g., US Treasury"
                    : formData.type === "p2p_lending" ? "e.g., Low Risk"
                    : formData.type === "startup_investment" ? "e.g., Technology"
                    : formData.type === "alternative_investment" ? "e.g., Art & Collectibles"
                    : formData.type === "insurance" ? "e.g., Term Life"
                    : "e.g., Technology"
                }
                style={{
                  borderWidth: 1,
                  borderColor: "#d1d5db",
                  borderRadius: 8,
                  padding: 12,
                  fontSize: 16,
                  backgroundColor: "#ffffff",
                }}
              />
            </View>
          )}

          {/* Country - Only show for non-listed assets */}
          {activeTab === "non-listed" && (
            <View style={{ marginBottom: 16 }}>
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "600",
                  color: "#111827",
                  marginBottom: 8,
                }}
              >
                Country (Optional)
              </Text>
              <TextInput
                value={formData.country}
                onChangeText={(text) =>
                  setFormData({ ...formData, country: text })
                }
                placeholder="e.g., United States"
                style={{
                  borderWidth: 1,
                  borderColor: "#d1d5db",
                  borderRadius: 8,
                  padding: 12,
                  fontSize: 16,
                  backgroundColor: "#ffffff",
                }}
              />
            </View>
          )}
        </ScrollView>

        {/* Footer */}
        <View
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            padding: 20,
            paddingBottom: insets.bottom + 20,
            backgroundColor: "#ffffff",
            borderTopWidth: 1,
            borderTopColor: "#e5e7eb",
          }}
        >
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={loading}
            style={{
              backgroundColor: loading ? "#d1d5db" : "#10b981",
              padding: 16,
              borderRadius: 12,
              alignItems: "center",
            }}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text
                style={{ fontSize: 16, fontWeight: "600", color: "#ffffff" }}
              >
                Add Investment
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingAnimatedView>
    </View>
  );
}
