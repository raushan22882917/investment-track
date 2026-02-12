import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  TextInput,
  Alert,
  StyleSheet,
  Modal,
  ActivityIndicator,
} from "react-native";
import { supabase } from "@/lib/supabase";
import {
  Bell,
  Mail,
  Smartphone,
  Phone,
  CheckCircle,
  AlertTriangle,
  Settings,
  Save,
  X,
  Info,
  Shield,
  TrendingUp,
  Calendar,
  DollarSign,
  ChevronRight,
} from "lucide-react-native";

interface AlertPreference {
  alert_type: string;
  delivery_method: "email" | "sms" | "both" | "none";
  enabled: boolean;
}

interface UserProfile {
  phone_number?: string;
  email_verified?: boolean;
  phone_verified?: boolean;
}

export const AlertSettings: React.FC<{ onClose?: () => void }> = ({ onClose }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [preferences, setPreferences] = useState<AlertPreference[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile>({});
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [newPhoneNumber, setNewPhoneNumber] = useState("");
  const [emailAlertsEnabled, setEmailAlertsEnabled] = useState(true);
  const [smsAlertsEnabled, setSmsAlertsEnabled] = useState(false);

  const alertTypes = [
    {
      key: "price_alerts",
      title: "Price Alerts",
      description: "Get notified when assets hit target prices",
      icon: TrendingUp,
      color: "#10b981",
    },
    {
      key: "portfolio_digest",
      title: "Portfolio Digest",
      description: "Weekly portfolio summary and insights",
      icon: Bell,
      color: "#3b82f6",
    },
    {
      key: "reminders",
      title: "Payment Reminders",
      description: "EMI, premium, and maturity date reminders",
      icon: Calendar,
      color: "#f59e0b",
    },
    {
      key: "risk_alerts",
      title: "Risk Alerts",
      description: "High risk and concentration warnings",
      icon: Shield,
      color: "#ef4444",
    },
    {
      key: "dividend_alerts",
      title: "Dividend Alerts",
      description: "Dividend declaration and payment notifications",
      icon: DollarSign,
      color: "#8b5cf6",
    },
  ];

  useEffect(() => {
    fetchAlertPreferences();
    fetchUserProfile();
  }, []);

  const fetchAlertPreferences = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("alert_preferences")
        .select("*")
        .eq("user_id", user.id);

      if (error) throw error;

      if (data && data.length > 0) {
        setPreferences(data);
        // Set global toggles based on any enabled preferences
        const hasEmailAlerts = data.some(p => p.enabled && (p.delivery_method === "email" || p.delivery_method === "both"));
        const hasSmsAlerts = data.some(p => p.enabled && (p.delivery_method === "sms" || p.delivery_method === "both"));
        setEmailAlertsEnabled(hasEmailAlerts);
        setSmsAlertsEnabled(hasSmsAlerts);
      } else {
        // Initialize default preferences
        initializeDefaultPreferences();
      }
    } catch (error) {
      console.error("Error fetching alert preferences:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("user_profiles")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (error && error.code !== "PGRST116") { // PGRST116 is "not found"
        throw error;
      }

      if (data) {
        setUserProfile(data);
      }
    } catch (error) {
      console.error("Error fetching user profile:", error);
    }
  };

  const initializeDefaultPreferences = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const defaultPrefs = alertTypes.map(type => ({
        user_id: user.id,
        alert_type: type.key,
        delivery_method: "email" as const,
        enabled: type.key === "price_alerts" || type.key === "risk_alerts",
      }));

      const { error } = await supabase
        .from("alert_preferences")
        .insert(defaultPrefs);

      if (error) throw error;

      setPreferences(defaultPrefs);
      setEmailAlertsEnabled(true);
    } catch (error) {
      console.error("Error initializing preferences:", error);
    }
  };

  const updatePreference = async (alertType: string, field: "enabled" | "delivery_method", value: any) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from("alert_preferences")
        .update({ [field]: value })
        .eq("user_id", user.id)
        .eq("alert_type", alertType);

      if (error) throw error;

      setPreferences(prev =>
        prev.map(p =>
          p.alert_type === alertType
            ? { ...p, [field]: value }
            : p
        )
      );
    } catch (error) {
      console.error("Error updating preference:", error);
      Alert.alert("Error", "Failed to update alert preference");
    }
  };

  const savePhoneNumber = async () => {
    if (!newPhoneNumber.trim()) {
      Alert.alert("Error", "Please enter a valid phone number");
      return;
    }

    try {
      setSaving(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from("user_profiles")
        .upsert({
          user_id: user.id,
          phone_number: newPhoneNumber.trim(),
          phone_verified: false, // You might want to implement SMS verification
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      setUserProfile(prev => ({ ...prev, phone_number: newPhoneNumber.trim() }));
      setShowPhoneModal(false);
      setNewPhoneNumber("");
      Alert.alert("Success", "Phone number saved successfully");
    } catch (error) {
      console.error("Error saving phone number:", error);
      Alert.alert("Error", "Failed to save phone number");
    } finally {
      setSaving(false);
    }
  };

  const getDeliveryMethodIcon = (method: string) => {
    switch (method) {
      case "email":
        return <Mail size={16} color="#6b7280" />;
      case "sms":
        return <Smartphone size={16} color="#6b7280" />;
      case "both":
        return <View style={{ flexDirection: "row", gap: 2 }}>
          <Mail size={14} color="#6b7280" />
          <Smartphone size={14} color="#6b7280" />
        </View>;
      default:
        return <X size={16} color="#6b7280" />;
    }
  };

  const getDeliveryMethodLabel = (method: string) => {
    switch (method) {
      case "email":
        return "Email";
      case "sms":
        return "SMS";
      case "both":
        return "Email + SMS";
      default:
        return "Disabled";
    }
  };

  const cycleDeliveryMethod = (alertType: string, currentMethod: string) => {
    const methods: Array<"email" | "sms" | "both" | "none"> = ["email", "sms", "both", "none"];
    const currentIndex = methods.indexOf(currentMethod as any);
    const nextMethod = methods[(currentIndex + 1) % methods.length];
    updatePreference(alertType, "delivery_method", nextMethod);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#10b981" />
        <Text style={styles.loadingText}>Loading alert settings...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Alert Settings</Text>
        <Text style={styles.subtitle}>Configure how you receive notifications</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Global Alert Toggles */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notification Channels</Text>
          
          <View style={styles.channelCard}>
            <View style={styles.channelItem}>
              <View style={styles.channelLeft}>
                <Mail size={20} color="#3b82f6" />
                <View style={styles.channelText}>
                  <Text style={styles.channelTitle}>Email Alerts</Text>
                  <Text style={styles.channelSubtitle}>Receive alerts via email</Text>
                </View>
              </View>
              <Switch
                value={emailAlertsEnabled}
                onValueChange={(value) => {
                  setEmailAlertsEnabled(value);
                  // Update all email preferences
                  preferences.forEach(p => {
                    if (p.delivery_method === "email" || p.delivery_method === "both") {
                      updatePreference(p.alert_type, "enabled", value);
                    }
                  });
                }}
                trackColor={{ false: "#e5e7eb", true: "#dbeafe" }}
                thumbColor="#3b82f6"
              />
            </View>

            <View style={[styles.channelItem, styles.borderTop]}>
              <View style={styles.channelLeft}>
                <Smartphone size={20} color="#10b981" />
                <View style={styles.channelText}>
                  <Text style={styles.channelTitle}>SMS Alerts</Text>
                  <Text style={styles.channelSubtitle}>
                    {userProfile.phone_number ? `To ${userProfile.phone_number}` : "No phone number set"}
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                {!userProfile.phone_number && (
                  <TouchableOpacity
                    style={styles.addButton}
                    onPress={() => setShowPhoneModal(true)}
                  >
                    <Phone size={16} color="#ffffff" />
                    <Text style={styles.addButtonText}>Add</Text>
                  </TouchableOpacity>
                )}
                <Switch
                  value={smsAlertsEnabled && !!userProfile.phone_number}
                  onValueChange={(value) => {
                    if (!userProfile.phone_number) {
                      setShowPhoneModal(true);
                      return;
                    }
                    setSmsAlertsEnabled(value);
                    // Update all SMS preferences
                    preferences.forEach(p => {
                      if (p.delivery_method === "sms" || p.delivery_method === "both") {
                        updatePreference(p.alert_type, "enabled", value);
                      }
                    });
                  }}
                  trackColor={{ false: "#e5e7eb", true: "#d1fae5" }}
                  thumbColor="#10b981"
                />
              </View>
            </View>
          </View>
        </View>

        {/* Alert Type Preferences */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Alert Types</Text>
          
          {alertTypes.map((alertType) => {
            const preference = preferences.find(p => p.alert_type === alertType.key);
            const Icon = alertType.icon;

            return (
              <View key={alertType.key} style={styles.alertCard}>
                <View style={styles.alertHeader}>
                  <View style={styles.alertLeft}>
                    <View style={[styles.alertIcon, { backgroundColor: `${alertType.color}20` }]}>
                      <Icon size={20} color={alertType.color} />
                    </View>
                    <View style={styles.alertText}>
                      <Text style={styles.alertTitle}>{alertType.title}</Text>
                      <Text style={styles.alertSubtitle}>{alertType.description}</Text>
                    </View>
                  </View>
                  <Switch
                    value={preference?.enabled || false}
                    onValueChange={(value) => updatePreference(alertType.key, "enabled", value)}
                    trackColor={{ false: "#e5e7eb", true: `${alertType.color}20` }}
                    thumbColor={preference?.enabled ? alertType.color : "#9ca3af"}
                  />
                </View>

                {preference?.enabled && (
                  <View style={styles.deliverySection}>
                    <Text style={styles.deliveryLabel}>Delivery Method</Text>
                    <TouchableOpacity
                      style={styles.deliveryButton}
                      onPress={() => cycleDeliveryMethod(alertType.key, preference.delivery_method)}
                    >
                      {getDeliveryMethodIcon(preference.delivery_method)}
                      <Text style={styles.deliveryText}>
                        {getDeliveryMethodLabel(preference.delivery_method)}
                      </Text>
                      <ChevronRight size={16} color="#9ca3af" />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* Info Section */}
        <View style={styles.infoSection}>
          <View style={styles.infoItem}>
            <Info size={16} color="#3b82f6" />
            <Text style={styles.infoText}>
              Email alerts use your configured SMTP settings. Configure them in App Settings.
            </Text>
          </View>
          <View style={styles.infoItem}>
            <Info size={16} color="#10b981" />
            <Text style={styles.infoText}>
              SMS alerts require Twilio configuration and may incur carrier charges.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Phone Number Modal */}
      <Modal
        visible={showPhoneModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Add Phone Number</Text>
            <TouchableOpacity onPress={() => setShowPhoneModal(false)}>
              <X size={24} color="#6b7280" />
            </TouchableOpacity>
          </View>

          <View style={styles.modalContent}>
            <Text style={styles.modalSubtitle}>
              Add your phone number to receive SMS alerts for important portfolio updates.
            </Text>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Phone Number</Text>
              <TextInput
                style={styles.input}
                value={newPhoneNumber}
                onChangeText={setNewPhoneNumber}
                placeholder="+1 (555) 123-4567"
                keyboardType="phone-pad"
                placeholderTextColor="#9ca3af"
              />
            </View>

            <TouchableOpacity
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              onPress={savePhoneNumber}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Save size={20} color="#ffffff" />
                  <Text style={styles.saveButtonText}>Save Phone Number</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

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
  header: {
    padding: 20,
    paddingBottom: 16,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: "#6b7280",
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 12,
  },
  channelCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    overflow: "hidden",
  },
  channelItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
  },
  borderTop: {
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
  },
  channelLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  channelText: {
    flex: 1,
  },
  channelTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 2,
  },
  channelSubtitle: {
    fontSize: 13,
    color: "#6b7280",
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#10b981",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 4,
  },
  addButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#ffffff",
  },
  alertCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    padding: 16,
    marginBottom: 12,
  },
  alertHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  alertLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  alertIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  alertText: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 2,
  },
  alertSubtitle: {
    fontSize: 13,
    color: "#6b7280",
    lineHeight: 18,
  },
  deliverySection: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
  },
  deliveryLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: "#111827",
    marginBottom: 8,
  },
  deliveryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    padding: 12,
  },
  deliveryText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#111827",
  },
  infoSection: {
    marginTop: 24,
    gap: 12,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 12,
    backgroundColor: "#f0f9ff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#bae6fd",
  },
  infoText: {
    fontSize: 12,
    color: "#0369a1",
    lineHeight: 16,
    flex: 1,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  modalSubtitle: {
    fontSize: 14,
    color: "#6b7280",
    marginBottom: 24,
    lineHeight: 20,
  },
  formGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    color: "#111827",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: "#ffffff",
    color: "#111827",
  },
  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#10b981",
    padding: 16,
    borderRadius: 8,
    gap: 8,
    marginTop: 24,
  },
  saveButtonDisabled: {
    backgroundColor: "#d1d5db",
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#ffffff",
  },
});
