import { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useAllAssets } from "@/utils/useAllAssets";
import {
  Bell,
  Trash2,
  DollarSign,
  Calendar,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Target,
  PieChart,
} from "lucide-react-native";
import { Header } from "@/components/Header";
import { FloatingAIChat } from "@/components/FloatingAIChat";

// Only import notifications for native builds
let Notifications: any = null;
if (Platform.OS !== 'web') {
  try {
    Notifications = require("expo-notifications");
    // Configure notification handler
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  } catch (error: any) {
    console.warn('Notifications not available:', error.message);
  }
}

interface GeneratedAlert {
  id: string;
  type: 'performance' | 'concentration' | 'asset' | 'diversification';
  severity: 'high' | 'medium' | 'low';
  title: string;
  message: string;
  icon: string;
  timestamp: string;
}

export default function AlertsScreen() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { assets, loading: assetsLoading } = useAllAssets(user?.id);
  
  const [alerts, setAlerts] = useState<any[]>([]);
  const [generatedAlerts, setGeneratedAlerts] = useState<GeneratedAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generatePortfolioAlerts = () => {
    if (!assets || assets.length === 0) return [];

    const newAlerts: GeneratedAlert[] = [];
    
    // Calculate portfolio metrics
    const totalValue = assets.reduce((sum, a) => {
      const value = Number(a.current_value || a.invested_amount || 0);
      return sum + value;
    }, 0);
    
    const totalInvested = assets.reduce((sum, a) => sum + Number(a.invested_amount || 0), 0);
    const totalGain = totalValue - totalInvested;
    const gainPercent = totalInvested > 0 ? (totalGain / totalInvested) * 100 : 0;

    // 1. Portfolio Performance Alert
    if (Math.abs(gainPercent) > 5) {
      newAlerts.push({
        id: `perf_${Date.now()}`,
        type: 'performance',
        severity: Math.abs(gainPercent) > 15 ? 'high' : 'medium',
        title: `Portfolio ${gainPercent > 0 ? 'Gain' : 'Loss'} Alert`,
        message: `Your portfolio is ${gainPercent > 0 ? 'up' : 'down'} ${Math.abs(gainPercent).toFixed(1)}% ($${Math.abs(totalGain).toFixed(2)})`,
        icon: gainPercent > 0 ? 'trending-up' : 'trending-down',
        timestamp: new Date().toISOString(),
      });
    }

    // 2. Concentration Risk Alerts
    const assetTypeMap = assets.reduce((acc: Record<string, number>, a) => {
      const type = a.type || "Other";
      const value = Number(a.current_value || a.invested_amount || 0);
      acc[type] = (acc[type] || 0) + value;
      return acc;
    }, {});

    Object.entries(assetTypeMap).forEach(([type, value]) => {
      const concentration = (Number(value) / totalValue) * 100;
      if (concentration > 40) {
        newAlerts.push({
          id: `conc_${Date.now()}_${type}`,
          type: 'concentration',
          severity: concentration > 60 ? 'high' : 'medium',
          title: 'Concentration Risk Detected',
          message: `${type.replace(/_/g, ' ').toUpperCase()} represents ${concentration.toFixed(1)}% of your portfolio. Consider diversifying to reduce risk.`,
          icon: 'target',
          timestamp: new Date().toISOString(),
        });
      }
    });

    // 3. Individual Asset Performance Alerts
    assets.forEach(asset => {
      const currentValue = Number(asset.current_value || asset.invested_amount || 0);
      const invested = Number(asset.invested_amount || 0);
      const assetGain = currentValue - invested;
      const assetGainPercent = invested > 0 ? (assetGain / invested) * 100 : 0;

      if (Math.abs(assetGainPercent) > 15) {
        newAlerts.push({
          id: `asset_${Date.now()}_${asset.id}`,
          type: 'asset',
          severity: Math.abs(assetGainPercent) > 25 ? 'high' : 'medium',
          title: `${asset.name} ${assetGainPercent > 0 ? 'Surge' : 'Drop'}`,
          message: `${asset.name} is ${assetGainPercent > 0 ? 'up' : 'down'} ${Math.abs(assetGainPercent).toFixed(1)}% ($${Math.abs(assetGain).toFixed(2)})`,
          icon: assetGainPercent > 0 ? 'trending-up' : 'trending-down',
          timestamp: new Date().toISOString(),
        });
      }
    });

    // 4. Diversification Alert
    const uniqueTypes = Object.keys(assetTypeMap).length;
    if (assets.length > 3 && uniqueTypes < 3) {
      newAlerts.push({
        id: `div_${Date.now()}`,
        type: 'diversification',
        severity: 'medium',
        title: 'Low Diversification',
        message: `You have ${assets.length} assets but only ${uniqueTypes} asset types. Consider diversifying across more asset classes.`,
        icon: 'pie-chart',
        timestamp: new Date().toISOString(),
      });
    }

    // 5. Asset Count Alert
    if (assets.length === 1) {
      newAlerts.push({
        id: `count_${Date.now()}`,
        type: 'diversification',
        severity: 'high',
        title: 'Single Asset Portfolio',
        message: 'Your portfolio contains only one asset. This creates high concentration risk. Consider adding more assets to diversify.',
        icon: 'alert-triangle',
        timestamp: new Date().toISOString(),
      });
    }

    return newAlerts;
  };

  const fetchAlertsAndReminders = async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setError(null);

    try {
      console.log("Fetching alerts...");
      
      // Fetch database alerts
      const { data: alertsData, error: alertsError } = await supabase
        .from("alerts")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (alertsError) {
        console.error("Alerts fetch error:", alertsError);
      } else {
        console.log("Fetched database alerts:", alertsData?.length || 0);
        setAlerts(alertsData || []);
      }

      // Generate portfolio-based alerts
      if (assets && assets.length > 0) {
        const portfolioAlerts = generatePortfolioAlerts();
        console.log("Generated portfolio alerts:", portfolioAlerts.length);
        setGeneratedAlerts(portfolioAlerts);
      }

    } catch (error: any) {
      console.error("Error fetching alerts:", error);
      setError(error.message || "Failed to load alerts. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (user?.id && !assetsLoading) {
      fetchAlertsAndReminders();
      requestNotificationPermissions();
    }
  }, [user, assets, assetsLoading]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAlertsAndReminders();
  };

  const requestNotificationPermissions = async () => {
    if (!Notifications) return;
    try {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== "granted") {
        await Notifications.requestPermissionsAsync();
      }
    } catch (error) {
      console.warn('Notification permissions error:', error);
    }
  };

  const deleteAlert = async (alertId: string) => {
    try {
      const { error } = await supabase
        .from("alerts")
        .delete()
        .eq("id", alertId)
        .eq("user_id", user?.id);

      if (error) throw error;
      fetchAlertsAndReminders();
    } catch (error) {
      console.error("Error deleting alert:", error);
      alert("Failed to delete alert");
    }
  };

  const getIconComponent = (iconName: string) => {
    switch (iconName) {
      case "trending-up":
        return TrendingUp;
      case "trending-down":
        return TrendingDown;
      case "alert-triangle":
        return AlertTriangle;
      case "target":
        return Target;
      case "dollar-sign":
        return DollarSign;
      case "pie-chart":
        return PieChart;
      default:
        return Calendar;
    }
  };

  if (!user) {
    return (
      <View style={{ flex: 1, backgroundColor: "#f9fafb" }}>
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
          }}
        >
          <Text style={{ fontSize: 16, color: "#6b7280" }}>
            Loading...
          </Text>
          <Text
            style={{
              fontSize: 14,
              color: "#6b7280",
              textAlign: "center",
            }}
          >
            Please log in to view alerts
          </Text>
        </View>
      </View>
    );
  }

  if (loading || assetsLoading) {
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
        <Text style={{ marginTop: 16, fontSize: 14, color: "#6b7280" }}>
          Analyzing your portfolio...
        </Text>
      </View>
    );
  }

  const totalAlerts = generatedAlerts.length + alerts.length;

  return (
    <View style={{ flex: 1, backgroundColor: "#f9fafb" }}>
      <Header title="Alerts" showBackButton={true} />

      {/* Info Banner */}
      <View
        style={{
          padding: 16,
          backgroundColor: "#dbeafe",
          borderBottomWidth: 1,
          borderBottomColor: "#93c5fd",
          flexDirection: "row",
          alignItems: "center",
        }}
      >
        <Bell size={20} color="#1e40af" style={{ marginRight: 12 }} />
        <Text
          style={{
            fontSize: 14,
            color: "#1e40af",
            flex: 1,
          }}
        >
          {totalAlerts} active alert{totalAlerts !== 1 ? 's' : ''} • Real-time portfolio monitoring
        </Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#10b981"]} />
        }
        contentContainerStyle={{
          padding: 20,
          paddingBottom: insets.bottom + 80,
        }}
      >
        {error && (
          <View style={{
            backgroundColor: "#fee2e2",
            borderRadius: 12,
            padding: 16,
            marginBottom: 20,
            borderWidth: 1,
            borderColor: "#fecaca",
          }}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
              <AlertTriangle size={20} color="#dc2626" />
              <Text style={{
                fontSize: 16,
                fontWeight: "600",
                color: "#dc2626",
                marginLeft: 8,
              }}>
                Error Loading Alerts
              </Text>
            </View>
            <Text style={{ fontSize: 14, color: "#991b1b", marginBottom: 12 }}>
              {error}
            </Text>
            <TouchableOpacity
              onPress={fetchAlertsAndReminders}
              style={{
                backgroundColor: "#dc2626",
                paddingHorizontal: 16,
                paddingVertical: 10,
                borderRadius: 8,
                alignSelf: "flex-start",
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "600", color: "#ffffff" }}>
                Try Again
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {totalAlerts === 0 ? (
          <View style={{ alignItems: "center", paddingTop: 60 }}>
            <Bell size={64} color="#d1d5db" />
            <Text
              style={{
                fontSize: 18,
                fontWeight: "600",
                color: "#6b7280",
                marginTop: 16,
              }}
            >
              No alerts at this time
            </Text>
            <Text
              style={{
                fontSize: 14,
                color: "#9ca3af",
                marginTop: 8,
                textAlign: "center",
              }}
            >
              {assets.length === 0 
                ? "Add investments to start receiving portfolio alerts"
                : "Your portfolio is performing well with no critical alerts"}
            </Text>
          </View>
        ) : (
          <>
            {/* Portfolio-Generated Alerts */}
            {generatedAlerts.length > 0 && (
              <View style={{ marginBottom: 24 }}>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: "bold",
                    color: "#111827",
                    marginBottom: 16,
                  }}
                >
                  Portfolio Alerts ({generatedAlerts.length})
                </Text>
                {generatedAlerts.map((alert) => {
                  const IconComponent = getIconComponent(alert.icon);
                  const severityColor = alert.severity === "high" ? "#dc2626" : alert.severity === "medium" ? "#f59e0b" : "#3b82f6";
                  const severityBg = alert.severity === "high" ? "#fee2e2" : alert.severity === "medium" ? "#fef3c7" : "#dbeafe";
                  const severityBorder = alert.severity === "high" ? "#fecaca" : alert.severity === "medium" ? "#fde68a" : "#bfdbfe";

                  return (
                    <View
                      key={alert.id}
                      style={{
                        backgroundColor: severityBg,
                        borderRadius: 12,
                        padding: 16,
                        marginBottom: 12,
                        borderWidth: 1,
                        borderColor: severityBorder,
                      }}
                    >
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "flex-start",
                        }}
                      >
                        <View
                          style={{
                            backgroundColor: "#ffffff",
                            borderRadius: 8,
                            padding: 8,
                            marginRight: 12,
                          }}
                        >
                          <IconComponent
                            size={20}
                            color={severityColor}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
                            <View
                              style={{
                                backgroundColor: severityColor,
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                                borderRadius: 4,
                                marginRight: 8,
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 10,
                                  fontWeight: "700",
                                  color: "#ffffff",
                                  textTransform: "uppercase",
                                }}
                              >
                                {alert.severity}
                              </Text>
                            </View>
                            <Text
                              style={{
                                fontSize: 11,
                                color: "#6b7280",
                              }}
                            >
                              {new Date(alert.timestamp).toLocaleTimeString()}
                            </Text>
                          </View>
                          <Text
                            style={{
                              fontSize: 16,
                              fontWeight: "600",
                              color: "#111827",
                              marginBottom: 6,
                            }}
                          >
                            {alert.title}
                          </Text>
                          <Text style={{ fontSize: 14, color: "#4b5563", lineHeight: 20 }}>
                            {alert.message}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Manual/Database Alerts */}
            {alerts.length > 0 && (
              <View>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: "bold",
                    color: "#111827",
                    marginBottom: 16,
                  }}
                >
                  Custom Alerts ({alerts.length})
                </Text>
                {alerts.map((alert) => (
                  <View
                    key={alert.id}
                    style={{
                      backgroundColor: "#ffffff",
                      borderRadius: 12,
                      padding: 16,
                      marginBottom: 12,
                      borderWidth: 1,
                      borderColor: "#e5e7eb",
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            marginBottom: 8,
                          }}
                        >
                          <View
                            style={{
                              backgroundColor: "#dbeafe",
                              borderRadius: 6,
                              padding: 6,
                              marginRight: 8,
                            }}
                          >
                            {alert.alert_type === "price_alert" ? (
                              <DollarSign size={16} color="#2563eb" />
                            ) : (
                              <Calendar size={16} color="#2563eb" />
                            )}
                          </View>
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: "600",
                              color: "#2563eb",
                              textTransform: "uppercase",
                            }}
                          >
                            {alert.alert_type.replace(/_/g, " ")}
                          </Text>
                        </View>
                        <Text
                          style={{
                            fontSize: 16,
                            fontWeight: "600",
                            color: "#111827",
                            marginBottom: 4,
                          }}
                        >
                          {alert.title}
                        </Text>
                        {alert.target_price && (
                          <Text style={{ fontSize: 14, color: "#6b7280" }}>
                            Target: ${parseFloat(alert.target_price).toFixed(2)}
                          </Text>
                        )}
                        {alert.due_date && (
                          <Text style={{ fontSize: 14, color: "#6b7280" }}>
                            Date: {new Date(alert.due_date).toLocaleDateString()}
                          </Text>
                        )}
                      </View>
                      <TouchableOpacity
                        onPress={() => deleteAlert(alert.id)}
                        style={{ padding: 8 }}
                      >
                        <Trash2 size={20} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
      <FloatingAIChat />
    </View>
  );
}
