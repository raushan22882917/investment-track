import { View, Text, ScrollView, TouchableOpacity, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "expo-router";
import {
  User,
  LogOut,
  Bell,
  DollarSign,
  HelpCircle,
} from "lucide-react-native";
import { DigestSettings } from "@/components/DigestSettings";

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signOut } = useAuth();

  const handleSignOut = async () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await signOut();
              router.replace('/(auth)/login');
            } catch (error) {
              console.error('Error signing out:', error);
              Alert.alert('Error', 'Failed to sign out. Please try again.');
            }
          },
        },
      ]
    );
  };

  const settingsOptions = [
    {
      icon: User,
      title: "Account",
      subtitle: "Manage your profile",
      onPress: () => Alert.alert('Coming Soon', 'Account settings coming soon!'),
    },
    {
      icon: Bell,
      title: "Notifications",
      subtitle: "Manage alerts and reminders",
      onPress: () => Alert.alert('Coming Soon', 'Notification settings coming soon!'),
    },
    {
      icon: DollarSign,
      title: "Subscription",
      subtitle: "Manage your Pro subscription",
      onPress: () => Alert.alert('Coming Soon', 'Subscription management coming soon!'),
    },
    {
      icon: HelpCircle,
      title: "Help & Support",
      subtitle: "Get help with the app",
      onPress: () => Alert.alert('Help', 'Contact support at support@example.com'),
    },
  ];

  return (
    <View
      style={{ flex: 1, backgroundColor: "#f9fafb", paddingTop: insets.top }}
    >
      {/* Header */}
      <View
        style={{
          padding: 20,
          backgroundColor: "#ffffff",
          borderBottomWidth: 1,
          borderBottomColor: "#e5e7eb",
        }}
      >
        <Text style={{ fontSize: 28, fontWeight: "bold", color: "#111827" }}>
          Settings
        </Text>
        <Text style={{ fontSize: 14, color: "#6b7280", marginTop: 4 }}>
          {user?.email}
        </Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: 20,
          paddingBottom: insets.bottom + 20,
        }}
      >
        {/* Portfolio Digest Settings */}
        <View style={{ marginBottom: 20 }}>
          <Text
            style={{
              fontSize: 12,
              fontWeight: "600",
              color: "#6b7280",
              textTransform: "uppercase",
              letterSpacing: 0.5,
              marginBottom: 12,
            }}
          >
            Notifications
          </Text>
          <DigestSettings />
        </View>

        {/* Settings Options */}
        <Text
          style={{
            fontSize: 12,
            fontWeight: "600",
            color: "#6b7280",
            textTransform: "uppercase",
            letterSpacing: 0.5,
            marginBottom: 12,
          }}
        >
          General
        </Text>
        <View
          style={{
            backgroundColor: "#ffffff",
            borderRadius: 12,
            borderWidth: 1,
            borderColor: "#e5e7eb",
            overflow: "hidden",
          }}
        >
          {settingsOptions.map((option, index) => {
            const Icon = option.icon;
            return (
              <TouchableOpacity
                key={index}
                onPress={option.onPress}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  padding: 16,
                  borderTopWidth: index > 0 ? 1 : 0,
                  borderTopColor: "#e5e7eb",
                }}
              >
                <Icon size={24} color="#10b981" />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "600",
                      color: "#111827",
                    }}
                  >
                    {option.title}
                  </Text>
                  <Text
                    style={{ fontSize: 14, color: "#6b7280", marginTop: 2 }}
                  >
                    {option.subtitle}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Sign Out Button */}
        <TouchableOpacity
          onPress={handleSignOut}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#ffffff",
            borderRadius: 12,
            padding: 16,
            marginTop: 20,
            borderWidth: 1,
            borderColor: "#e5e7eb",
          }}
        >
          <LogOut size={20} color="#ef4444" />
          <Text
            style={{
              fontSize: 16,
              fontWeight: "600",
              color: "#ef4444",
              marginLeft: 8,
            }}
          >
            Sign Out
          </Text>
        </TouchableOpacity>

        {/* App Version */}
        <Text
          style={{
            fontSize: 12,
            color: "#9ca3af",
            textAlign: "center",
            marginTop: 20,
          }}
        >
          Version 1.0.0
        </Text>
      </ScrollView>
    </View>
  );
}
