import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "expo-router";
import { User, Bell, Settings, X, ChevronLeft, ArrowLeft } from "lucide-react-native";

interface HeaderProps {
  title: string;
  showBackButton?: boolean;
  showProfile?: boolean;
  showNotifications?: boolean;
  showSettings?: boolean;
  onBackPress?: () => void;
  rightAction?: React.ReactNode;
}

export function Header({
  title,
  showBackButton = false,
  showProfile = true,
  showNotifications = false,
  showSettings = false,
  onBackPress,
  rightAction,
}: HeaderProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const router = useRouter();

  const handleProfilePress = () => {
    // Check if profile route exists before navigating
    if (showProfile !== false) {
      router.push("/profile");
    } else {
      // If profile doesn't exist, navigate to not found page
      router.push("/(tabs)/profile-not-found");
    }
  };

  const handleNotificationsPress = () => {
    router.push("/(tabs)/notifications");
  };

  const handleSettingsPress = () => {
    router.push("/settings");
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.content}>
        {/* Left side */}
        <View style={styles.leftSide}>
          {showBackButton && (
            <TouchableOpacity 
              onPress={onBackPress || (() => router.back())} 
              style={styles.backButton}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <ArrowLeft size={24} color="#111827" />
            </TouchableOpacity>
          )}
        </View>

        {/* Center - Title */}
        <View style={styles.center}>
          <Text style={styles.title}>{title}</Text>
        </View>

        {/* Right side */}
        <View style={styles.rightSide}>
          {rightAction || (
            <>
              {showNotifications && (
                <TouchableOpacity onPress={handleNotificationsPress} style={styles.iconButton}>
                  <Bell size={20} color="#6b7280" />
                </TouchableOpacity>
              )}
              {showSettings && (
                <TouchableOpacity onPress={handleSettingsPress} style={styles.iconButton}>
                  <Settings size={20} color="#6b7280" />
                </TouchableOpacity>
              )}
              {showProfile && (
                <TouchableOpacity onPress={handleProfilePress} style={styles.profileButton}>
                  <View style={styles.profileAvatar}>
                    <User size={16} color="#ffffff" />
                  </View>
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    minHeight: 60,
  },
  leftSide: {
    flexDirection: "row",
    alignItems: "center",
    minWidth: 40,
  },
  center: {
    flex: 1,
    alignItems: "center",
  },
  rightSide: {
    flexDirection: "row",
    alignItems: "center",
    minWidth: 40,
    justifyContent: "flex-end",
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
    textAlign: "center",
  },
  backButton: {
    padding: 8,
    marginLeft: -8,
    borderRadius: 8,
  },
  iconButton: {
    padding: 8,
    marginLeft: 8,
  },
  profileButton: {
    marginLeft: 8,
  },
  profileAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#10b981",
    justifyContent: "center",
    alignItems: "center",
  },
});
