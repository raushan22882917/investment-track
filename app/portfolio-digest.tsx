import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { Header } from "@/components/Header";
import { supabase } from "@/lib/supabase";
import {
  FileText,
  Calendar,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Shield,
  PieChart,
  Bell,
  Mail,
  Smartphone,
  Download,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  Info,
  Settings,
} from "lucide-react-native";

interface DigestData {
  userId: string;
  totalWorth: number;
  dayChange: number;
  dayChangePercent: number;
  topGainer: { name: string; change: number };
  topLoser: { name: string; change: number };
  riskScore: number;
  diversificationScore: number;
  assetBreakdown: { type: string; value: number; percent: number }[];
  alerts: string[];
  recommendations: string[];
  generatedAt: string;
}

interface DigestHistory {
  id: string;
  digest_data: DigestData;
  created_at: string;
  email_sent: boolean;
  sms_sent: boolean;
}

export default function PortfolioDigestScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentDigest, setCurrentDigest] = useState<DigestData | null>(null);
  const [digestHistory, setDigestHistory] = useState<DigestHistory[]>([]);
  const [preferences, setPreferences] = useState<any>(null);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (user?.id) {
      fetchDigestData();
      fetchDigestHistory();
      fetchPreferences();
    }
  }, [user]);

  const fetchDigestData = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase.functions.invoke('portfolio-digest', {
        body: { userId: user?.id }
      });

      if (error) throw error;
      
      if (data?.digestsSent > 0) {
        // Get the latest digest from alert_history
        const { data: latestDigest } = await supabase
          .from("alert_history")
          .select("data, created_at")
          .eq("user_id", user?.id)
          .eq("alert_type", "portfolio_digest")
          .order("created_at", { ascending: false })
          .limit(1)
          .single();

        if (latestDigest) {
          setCurrentDigest({
            ...latestDigest.data,
            generatedAt: latestDigest.created_at,
          });
        }
      }
    } catch (error) {
      console.error("Error fetching digest:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDigestHistory = async () => {
    try {
      const { data, error } = await supabase
        .from("alert_history")
        .select("id, data, created_at, email_sent, sms_sent")
        .eq("user_id", user?.id)
        .eq("alert_type", "portfolio_digest")
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      setDigestHistory(data?.map(item => ({
        id: item.id,
        digest_data: item.data,
        created_at: item.created_at,
        email_sent: item.email_sent,
        sms_sent: item.sms_sent,
      })) || []);
    } catch (error) {
      console.error("Error fetching digest history:", error);
    }
  };

  const fetchPreferences = async () => {
    try {
      const { data, error } = await supabase
        .from("alert_preferences")
        .select("*")
        .eq("user_id", user?.id)
        .eq("alert_type", "portfolio_digest")
        .single();

      if (error && error.code !== "PGRST116") {
        throw error;
      }
      setPreferences(data);
    } catch (error) {
      console.error("Error fetching preferences:", error);
    }
  };

  const generateDigest = async () => {
    try {
      setGenerating(true);
      const { data, error } = await supabase.functions.invoke('portfolio-digest', {
        body: { userId: user?.id, forceGenerate: true }
      });

      if (error) throw error;

      Alert.alert("Success", "Portfolio digest generated successfully!");
      fetchDigestData();
      fetchDigestHistory();
    } catch (error) {
      console.error("Error generating digest:", error);
      Alert.alert("Error", "Failed to generate portfolio digest");
    } finally {
      setGenerating(false);
    }
  };

  const sendDigestNow = async (deliveryMethod: "email" | "sms" | "both") => {
    if (!currentDigest) return;

    try {
      const userEmail = user?.email;
      if (!userEmail && (deliveryMethod === "email" || deliveryMethod === "both")) {
        Alert.alert("Error", "No email address found");
        return;
      }

      // Get phone number for SMS
      let phoneNumber = null;
      if (deliveryMethod === "sms" || deliveryMethod === "both") {
        const { data: profile } = await supabase
          .from("user_profiles")
          .select("phone_number")
          .eq("user_id", user?.id)
          .single();

        phoneNumber = profile?.phone_number;
        if (!phoneNumber && (deliveryMethod === "sms" || deliveryMethod === "both")) {
          Alert.alert("Error", "No phone number found. Please add your phone number in Alert Settings.");
          return;
        }
      }

      let emailSent = false;
      let smsSent = false;

      // Send email
      if (deliveryMethod === "email" || deliveryMethod === "both") {
        try {
          const { error: emailError } = await supabase.functions.invoke('send-email', {
            body: {
              to: userEmail,
              subject: "📊 Your Portfolio Digest",
              message: formatDigestEmail(currentDigest),
            }
          });

          if (!emailError) emailSent = true;
        } catch (emailErr) {
          console.error("Email error:", emailErr);
        }
      }

      // Send SMS
      if (deliveryMethod === "sms" || deliveryMethod === "both") {
        try {
          const { error: smsError } = await supabase.functions.invoke('send-sms', {
            body: {
              to: phoneNumber!,
              message: formatDigestSMS(currentDigest),
            }
          });

          if (!smsError) smsSent = true;
        } catch (smsErr) {
          console.error("SMS error:", smsErr);
        }
      }

      // Log the delivery
      await supabase.from("alert_history").insert({
        user_id: user?.id,
        alert_type: "portfolio_digest",
        severity: "low",
        title: "📊 Portfolio Digest",
        message: "Portfolio digest sent manually",
        data: currentDigest,
        email_sent: emailSent,
        sms_sent: smsSent,
        read: false,
        dismissed: false,
      });

      const method = deliveryMethod === "both" ? "email and SMS" : deliveryMethod;
      Alert.alert(
        "Success", 
        `Portfolio digest sent via ${method}${emailSent ? " (✓)" : ""}${smsSent ? " (✓)" : ""}`
      );
    } catch (error) {
      console.error("Error sending digest:", error);
      Alert.alert("Error", "Failed to send portfolio digest");
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchDigestData(), fetchDigestHistory(), fetchPreferences()]);
    setRefreshing(false);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatDigestEmail = (digest: DigestData): string => {
    const changeEmoji = digest.dayChangePercent >= 0 ? "📈" : "📉";
    const changeSign = digest.dayChangePercent >= 0 ? "+" : "";
    
    let email = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 20px; border-radius: 10px 10px 0 0;">
          <h1 style="margin: 0; font-size: 24px;">📊 Your Portfolio Digest</h1>
          <p style="margin: 10px 0 0 0; opacity: 0.9;">Generated on ${new Date(digest.generatedAt).toLocaleDateString()}</p>
        </div>
        <div style="background: #f9fafb; padding: 20px; border-radius: 0 0 10px 10px; border: 1px solid #e5e7eb;">
          
          <div style="background: white; padding: 15px; border-radius: 8px; margin: 15px 0;">
            <h2 style="margin: 0 0 15px 0; color: #111827;">Portfolio Overview</h2>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
              <div>
                <p style="margin: 0; color: #6b7280; font-size: 14px;">Total Worth</p>
                <p style="margin: 5px 0 0 0; font-size: 24px; font-weight: bold; color: #111827;">${formatCurrency(digest.totalWorth)}</p>
              </div>
              <div>
                <p style="margin: 0; color: #6b7280; font-size: 14px;">Daily Change</p>
                <p style="margin: 5px 0 0 0; font-size: 24px; font-weight: bold; color: ${digest.dayChangePercent >= 0 ? "#10b981" : "#ef4444"};">
                  ${changeSign}${digest.dayChangePercent.toFixed(2)}%
                </p>
              </div>
            </div>
          </div>

          <div style="background: white; padding: 15px; border-radius: 8px; margin: 15px 0;">
            <h2 style="margin: 0 0 15px 0; color: #111827;">Performance</h2>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
              <div>
                <p style="margin: 0; color: #6b7280; font-size: 14px;">🏆 Top Gainer</p>
                <p style="margin: 5px 0 0 0; font-weight: bold; color: #111827;">${digest.topGainer.name}</p>
                <p style="margin: 0; color: #10b981; font-size: 14px;">+${digest.topGainer.change.toFixed(2)}%</p>
              </div>
              <div>
                <p style="margin: 0; color: #6b7280; font-size: 14px;">📉 Top Loser</p>
                <p style="margin: 5px 0 0 0; font-weight: bold; color: #111827;">${digest.topLoser.name}</p>
                <p style="margin: 0; color: #ef4444; font-size: 14px;">${digest.topLoser.change.toFixed(2)}%</p>
              </div>
            </div>
          </div>

          <div style="background: white; padding: 15px; border-radius: 8px; margin: 15px 0;">
            <h2 style="margin: 0 0 15px 0; color: #111827;">Risk Analysis</h2>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
              <div>
                <p style="margin: 0; color: #6b7280; font-size: 14px;">Risk Score</p>
                <p style="margin: 5px 0 0 0; font-size: 20px; font-weight: bold; color: ${digest.riskScore >= 7 ? "#ef4444" : digest.riskScore >= 4 ? "#f59e0b" : "#10b981"};">
                  ${digest.riskScore}/10
                </p>
              </div>
              <div>
                <p style="margin: 0; color: #6b7280; font-size: 14px;">Diversification</p>
                <p style="margin: 5px 0 0 0; font-size: 20px; font-weight: bold; color: ${digest.diversificationScore >= 70 ? "#10b981" : digest.diversificationScore >= 40 ? "#f59e0b" : "#ef4444"};">
                  ${digest.diversificationScore}/100
                </p>
              </div>
            </div>
          </div>

          ${digest.alerts.length > 0 ? `
          <div style="background: #fef3c7; padding: 15px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #f59e0b;">
            <h3 style="margin: 0 0 10px 0; color: #92400e;">⚠️ Alerts</h3>
            ${digest.alerts.map(alert => `<p style="margin: 5px 0; color: #92400e;">• ${alert}</p>`).join('')}
          </div>
          ` : ''}

          ${digest.recommendations.length > 0 ? `
          <div style="background: #f0fdf4; padding: 15px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #10b981;">
            <h3 style="margin: 0 0 10px 0; color: #166534;">💡 Recommendations</h3>
            ${digest.recommendations.map(rec => `<p style="margin: 5px 0; color: #166534;">• ${rec}</p>`).join('')}
          </div>
          ` : ''}

          <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
            <p style="font-size: 12px; color: #6b7280; margin: 0;">
              This portfolio digest was generated by your Investment Tracking App.
              <br>You can manage your digest preferences in the app settings.
            </p>
          </div>
        </div>
      </div>
    `;
    return email;
  };

  const formatDigestSMS = (digest: DigestData): string => {
    const changeEmoji = digest.dayChangePercent >= 0 ? "📈" : "📉";
    const changeSign = digest.dayChangePercent >= 0 ? "+" : "";
    
    let message = `📊 PORTFOLIO DIGEST\n\n`;
    message += `Total: ${formatCurrency(digest.totalWorth)}\n`;
    message += `Change: ${changeSign}${digest.dayChangePercent.toFixed(2)}%\n`;
    message += `Risk: ${digest.riskScore}/10 | Diversity: ${digest.diversificationScore}/100\n\n`;
    
    if (digest.alerts.length > 0) {
      message += `⚠️ ${digest.alerts.length} alert(s)\n`;
    }
    
    if (digest.recommendations.length > 0) {
      message += `💡 ${digest.recommendations.length} recommendation(s)\n`;
    }
    
    return message;
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#10b981" />
        <Text style={styles.loadingText}>Loading portfolio digest...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Header 
        title="Portfolio Digest" 
        showBackButton={true}
        rightAction={
          <TouchableOpacity
            onPress={onRefresh}
            disabled={refreshing}
            style={{ padding: 8 }}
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
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#10b981"]} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Current Digest */}
        {currentDigest ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <FileText size={20} color="#10b981" />
              <Text style={styles.sectionTitle}>Latest Digest</Text>
              <Text style={styles.sectionDate}>
                {new Date(currentDigest.generatedAt).toLocaleDateString()}
              </Text>
            </View>

            <View style={styles.digestCard}>
              {/* Portfolio Overview */}
              <View style={styles.overviewSection}>
                <View style={styles.overviewRow}>
                  <View style={styles.overviewItem}>
                    <Text style={styles.overviewLabel}>Total Worth</Text>
                    <Text style={styles.overviewValue}>
                      {formatCurrency(currentDigest.totalWorth)}
                    </Text>
                  </View>
                  <View style={styles.overviewItem}>
                    <Text style={styles.overviewLabel}>Daily Change</Text>
                    <View style={styles.changeRow}>
                      {currentDigest.dayChangePercent >= 0 ? (
                        <TrendingUp size={16} color="#10b981" />
                      ) : (
                        <TrendingDown size={16} color="#ef4444" />
                      )}
                      <Text style={[
                        styles.overviewValue,
                        { color: currentDigest.dayChangePercent >= 0 ? "#10b981" : "#ef4444" }
                      ]}>
                        {currentDigest.dayChangePercent >= 0 ? "+" : ""}
                        {currentDigest.dayChangePercent.toFixed(2)}%
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              {/* Performance */}
              <View style={styles.performanceSection}>
                <Text style={styles.performanceTitle}>Performance</Text>
                <View style={styles.performanceRow}>
                  <View style={styles.performanceItem}>
                    <TrendingUp size={16} color="#10b981" />
                    <View style={styles.performanceText}>
                      <Text style={styles.performanceName}>{currentDigest.topGainer.name}</Text>
                      <Text style={styles.performanceValue}>+{currentDigest.topGainer.change.toFixed(2)}%</Text>
                    </View>
                  </View>
                  <View style={styles.performanceItem}>
                    <TrendingDown size={16} color="#ef4444" />
                    <View style={styles.performanceText}>
                      <Text style={styles.performanceName}>{currentDigest.topLoser.name}</Text>
                      <Text style={styles.performanceValue}>{currentDigest.topLoser.change.toFixed(2)}%</Text>
                    </View>
                  </View>
                </View>
              </View>

              {/* Risk Analysis */}
              <View style={styles.riskSection}>
                <Text style={styles.riskTitle}>Risk Analysis</Text>
                <View style={styles.riskRow}>
                  <View style={styles.riskItem}>
                    <Shield size={16} color={currentDigest.riskScore >= 7 ? "#ef4444" : currentDigest.riskScore >= 4 ? "#f59e0b" : "#10b981"} />
                    <View style={styles.riskText}>
                      <Text style={styles.riskLabel}>Risk Score</Text>
                      <Text style={[styles.riskValue, { color: currentDigest.riskScore >= 7 ? "#ef4444" : currentDigest.riskScore >= 4 ? "#f59e0b" : "#10b981" }]}>
                        {currentDigest.riskScore}/10
                      </Text>
                    </View>
                  </View>
                  <View style={styles.riskItem}>
                    <PieChart size={16} color={currentDigest.diversificationScore >= 70 ? "#10b981" : currentDigest.diversificationScore >= 40 ? "#f59e0b" : "#ef4444"} />
                    <View style={styles.riskText}>
                      <Text style={styles.riskLabel}>Diversification</Text>
                      <Text style={[styles.riskValue, { color: currentDigest.diversificationScore >= 70 ? "#10b981" : currentDigest.diversificationScore >= 40 ? "#f59e0b" : "#ef4444" }]}>
                        {currentDigest.diversificationScore}/100
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              {/* Alerts */}
              {currentDigest.alerts.length > 0 && (
                <View style={styles.alertsSection}>
                  <Text style={styles.alertsTitle}>Alerts</Text>
                  {currentDigest.alerts.map((alert, index) => (
                    <View key={index} style={styles.alertItem}>
                      <AlertTriangle size={14} color="#f59e0b" />
                      <Text style={styles.alertText}>{alert}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Recommendations */}
              {currentDigest.recommendations.length > 0 && (
                <View style={styles.recommendationsSection}>
                  <Text style={styles.recommendationsTitle}>Recommendations</Text>
                  {currentDigest.recommendations.map((rec, index) => (
                    <View key={index} style={styles.recommendationItem}>
                      <Info size={14} color="#10b981" />
                      <Text style={styles.recommendationText}>{rec}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Action Buttons */}
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={[styles.actionButton, styles.generateButton]}
                onPress={generateDigest}
                disabled={generating}
              >
                {generating ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <RefreshCw size={16} color="#ffffff" />
                )}
                <Text style={styles.actionButtonText}>
                  {generating ? "Generating..." : "Generate New"}
                </Text>
              </TouchableOpacity>

              <View style={styles.sendButtons}>
                <TouchableOpacity
                  style={[styles.actionButton, styles.emailButton]}
                  onPress={() => sendDigestNow("email")}
                >
                  <Mail size={16} color="#ffffff" />
                  <Text style={styles.actionButtonText}>Email</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionButton, styles.smsButton]}
                  onPress={() => sendDigestNow("sms")}
                >
                  <Smartphone size={16} color="#ffffff" />
                  <Text style={styles.actionButtonText}>SMS</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.emptyState}>
            <FileText size={64} color="#d1d5db" />
            <Text style={styles.emptyTitle}>No Digest Available</Text>
            <Text style={styles.emptySubtitle}>
              Generate your first portfolio digest to see insights and recommendations
            </Text>
            <TouchableOpacity
              style={[styles.actionButton, styles.generateButton]}
              onPress={generateDigest}
              disabled={generating}
            >
              {generating ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <RefreshCw size={16} color="#ffffff" />
              )}
              <Text style={styles.actionButtonText}>
                {generating ? "Generating..." : "Generate Digest"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Preferences */}
        {preferences && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Bell size={20} color="#6b7280" />
              <Text style={styles.sectionTitle}>Delivery Preferences</Text>
            </View>

            <View style={styles.preferencesCard}>
              <View style={styles.preferenceItem}>
                <View style={styles.preferenceLeft}>
                  <Mail size={16} color="#3b82f6" />
                  <Text style={styles.preferenceText}>Email Delivery</Text>
                </View>
                <View style={styles.preferenceRight}>
                  <Text style={[
                    styles.preferenceStatus,
                    { color: (preferences.delivery_method === "email" || preferences.delivery_method === "both") && preferences.enabled ? "#10b981" : "#6b7280" }
                  ]}>
                    {(preferences.delivery_method === "email" || preferences.delivery_method === "both") && preferences.enabled ? "Enabled" : "Disabled"}
                  </Text>
                </View>
              </View>

              <View style={styles.preferenceItem}>
                <View style={styles.preferenceLeft}>
                  <Smartphone size={16} color="#10b981" />
                  <Text style={styles.preferenceText}>SMS Delivery</Text>
                </View>
                <View style={styles.preferenceRight}>
                  <Text style={[
                    styles.preferenceStatus,
                    { color: (preferences.delivery_method === "sms" || preferences.delivery_method === "both") && preferences.enabled ? "#10b981" : "#6b7280" }
                  ]}>
                    {(preferences.delivery_method === "sms" || preferences.delivery_method === "both") && preferences.enabled ? "Enabled" : "Disabled"}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.configureButton}
                onPress={() => router.push("/alert-settings")}
              >
                <Settings size={16} color="#6b7280" />
                <Text style={styles.configureText}>Configure in Alert Settings</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* History */}
        {digestHistory.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Calendar size={20} color="#6b7280" />
              <Text style={styles.sectionTitle}>Recent Digests</Text>
            </View>

            {digestHistory.map((item, index) => (
              <View key={item.id} style={styles.historyItem}>
                <View style={styles.historyLeft}>
                  <View style={styles.historyIcon}>
                    <FileText size={16} color="#6b7280" />
                  </View>
                  <View style={styles.historyText}>
                    <Text style={styles.historyDate}>
                      {new Date(item.created_at).toLocaleDateString()}
                    </Text>
                    <Text style={styles.historyTime}>
                      {new Date(item.created_at).toLocaleTimeString()}
                    </Text>
                  </View>
                </View>
                <View style={styles.historyDelivery}>
                  {item.email_sent && <Mail size={14} color="#10b981" />}
                  {item.sms_sent && <Smartphone size={14} color="#10b981" />}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9fafb",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f9fafb",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#6b7280",
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
    flex: 1,
  },
  sectionDate: {
    fontSize: 12,
    color: "#6b7280",
  },
  digestCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  overviewSection: {
    marginBottom: 20,
  },
  overviewRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  overviewItem: {
    flex: 1,
  },
  overviewLabel: {
    fontSize: 12,
    color: "#6b7280",
    marginBottom: 4,
  },
  overviewValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  changeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  performanceSection: {
    marginBottom: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  performanceTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 12,
  },
  performanceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  performanceItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  performanceText: {
    flex: 1,
  },
  performanceName: {
    fontSize: 13,
    fontWeight: "500",
    color: "#111827",
  },
  performanceValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  riskSection: {
    marginBottom: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  riskTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 12,
  },
  riskRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  riskItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  riskText: {
    flex: 1,
  },
  riskLabel: {
    fontSize: 12,
    color: "#6b7280",
    marginBottom: 2,
  },
  riskValue: {
    fontSize: 16,
    fontWeight: "600",
  },
  alertsSection: {
    marginBottom: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  alertsTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 12,
  },
  alertItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 8,
  },
  alertText: {
    fontSize: 13,
    color: "#92400e",
    flex: 1,
    lineHeight: 18,
  },
  recommendationsSection: {
    marginBottom: 20,
  },
  recommendationsTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 12,
  },
  recommendationItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 8,
  },
  recommendationText: {
    fontSize: 13,
    color: "#166534",
    flex: 1,
    lineHeight: 18,
  },
  actionButtons: {
    marginTop: 20,
    gap: 12,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  generateButton: {
    backgroundColor: "#10b981",
  },
  emailButton: {
    backgroundColor: "#3b82f6",
    flex: 1,
  },
  smsButton: {
    backgroundColor: "#10b981",
    flex: 1,
  },
  sendButtons: {
    flexDirection: "row",
    gap: 8,
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#ffffff",
  },
  emptyState: {
    alignItems: "center",
    padding: 40,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: "#6b7280",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 24,
  },
  preferencesCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    padding: 16,
  },
  preferenceItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
  },
  preferenceLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  preferenceText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#111827",
  },
  preferenceRight: {
    alignItems: "flex-end",
  },
  preferenceStatus: {
    fontSize: 12,
    fontWeight: "500",
  },
  configureButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 12,
    backgroundColor: "#f9fafb",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    marginTop: 8,
  },
  configureText: {
    fontSize: 13,
    color: "#6b7280",
  },
  historyItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  historyLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  historyIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#f9fafb",
    justifyContent: "center",
    alignItems: "center",
  },
  historyText: {
    flex: 1,
  },
  historyDate: {
    fontSize: 14,
    fontWeight: "500",
    color: "#111827",
  },
  historyTime: {
    fontSize: 12,
    color: "#6b7280",
  },
  historyDelivery: {
    flexDirection: "row",
    gap: 4,
  },
});
