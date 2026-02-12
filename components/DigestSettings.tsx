import { useState, useEffect } from "react";
import { View, Text, Switch, TouchableOpacity, ActivityIndicator } from "react-native";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { Bell, Clock, Mail } from "lucide-react-native";

export function DigestSettings() {
  const { user } = useAuth();
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user?.id) {
      loadPreferences();
    }
  }, [user]);

  const loadPreferences = async () => {
    try {
      const { data, error } = await supabase
        .from("alert_preferences")
        .select("enabled")
        .eq("user_id", user?.id)
        .eq("alert_type", "portfolio_digest")
        .maybeSingle();

      if (error && error.code !== "PGRST116") throw error;

      setEnabled(data?.enabled || false);
    } catch (error) {
      console.error("Error loading digest preferences:", error);
    } finally {
      setLoading(false);
    }
  };

  const toggleDigest = async (value: boolean) => {
    if (!user?.id) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from("alert_preferences")
        .upsert(
          {
            user_id: user.id,
            alert_type: "portfolio_digest",
            enabled: value,
            frequency: "twice_daily",
            delivery_channels: ["in_app", "push"],
          },
          { onConflict: "user_id,alert_type" }
        );

      if (error) throw error;

      setEnabled(value);
    } catch (error) {
      console.error("Error updating digest preferences:", error);
      alert("Failed to update preferences");
    } finally {
      setSaving(false);
    }
  };

  const testDigest = async () => {
    if (!user?.id) return;

    setSaving(true);
    try {
      const { data, error } = await supabase.functions.invoke("portfolio-digest");

      if (error) throw error;

      alert("Test digest sent! Check your Alerts tab.");
    } catch (error: any) {
      console.error("Error sending test digest:", error);
      alert(`Failed to send test digest: ${error.message}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={{ padding: 20, alignItems: "center" }}>
        <ActivityIndicator size="small" color="#10b981" />
      </View>
    );
  }

  return (
    <View
      style={{
        backgroundColor: "#ffffff",
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: "#e5e7eb",
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
        <View
          style={{
            backgroundColor: "#dbeafe",
            borderRadius: 8,
            padding: 8,
            marginRight: 12,
          }}
        >
          <Bell size={20} color="#2563eb" />
        </View>
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontSize: 16,
              fontWeight: "600",
              color: "#111827",
              marginBottom: 2,
            }}
          >
            Portfolio Digest
          </Text>
          <Text style={{ fontSize: 13, color: "#6b7280" }}>
            Receive portfolio summaries twice daily
          </Text>
        </View>
        <Switch
          value={enabled}
          onValueChange={toggleDigest}
          disabled={saving}
          trackColor={{ false: "#d1d5db", true: "#86efac" }}
          thumbColor={enabled ? "#10b981" : "#f3f4f6"}
        />
      </View>

      {enabled && (
        <>
          <View
            style={{
              backgroundColor: "#f9fafb",
              borderRadius: 8,
              padding: 12,
              marginBottom: 12,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
              <Clock size={16} color="#6b7280" style={{ marginRight: 8 }} />
              <Text style={{ fontSize: 14, fontWeight: "600", color: "#374151" }}>
                Delivery Schedule
              </Text>
            </View>
            <Text style={{ fontSize: 13, color: "#6b7280", marginLeft: 24 }}>
              • Morning: 8:00 AM
            </Text>
            <Text style={{ fontSize: 13, color: "#6b7280", marginLeft: 24 }}>
              • Evening: 8:00 PM
            </Text>
          </View>

          <View
            style={{
              backgroundColor: "#f0fdf4",
              borderRadius: 8,
              padding: 12,
              marginBottom: 12,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: "600", color: "#166534", marginBottom: 4 }}>
              📊 What's Included:
            </Text>
            <Text style={{ fontSize: 12, color: "#15803d", marginLeft: 12 }}>
              • Total portfolio worth & daily change
            </Text>
            <Text style={{ fontSize: 12, color: "#15803d", marginLeft: 12 }}>
              • Top gainers and losers
            </Text>
            <Text style={{ fontSize: 12, color: "#15803d", marginLeft: 12 }}>
              • Risk score & diversification analysis
            </Text>
            <Text style={{ fontSize: 12, color: "#15803d", marginLeft: 12 }}>
              • Personalized recommendations
            </Text>
          </View>

          <TouchableOpacity
            onPress={testDigest}
            disabled={saving}
            style={{
              backgroundColor: "#2563eb",
              borderRadius: 8,
              padding: 12,
              alignItems: "center",
              flexDirection: "row",
              justifyContent: "center",
            }}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Mail size={16} color="#ffffff" style={{ marginRight: 8 }} />
                <Text style={{ fontSize: 14, fontWeight: "600", color: "#ffffff" }}>
                  Send Test Digest
                </Text>
              </>
            )}
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}
