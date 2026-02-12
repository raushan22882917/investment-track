import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
  StyleSheet,
  ViewStyle,
  TextStyle,
  Modal,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "expo-router";
import { Header } from "@/components/Header";
import { AssetImage } from "@/components/AssetImage";
import { PrivacySettings } from "@/components/PrivacySettings";
import { HelpSupport } from "@/components/HelpSupport";
import { AlertSettings } from "@/components/AlertSettings";
import { AppSettings } from "@/components/AppSettings";
import { supabase } from "@/lib/supabase";
import usePortfolioCalc from "@/utils/usePortfolioCalc";
import { useAllAssets } from "@/utils/useAllAssets";
import {
  User,
  Mail,
  Settings,
  Bell,
  Shield,
  HelpCircle,
  LogOut,
  ChevronRight,
  Moon,
  Globe,
  Phone,
  MessageSquare,
  Smartphone,
  CheckCircle,
  AlertTriangle,
  Info,
  X,
} from "lucide-react-native";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const router = useRouter();
  const { calculatePortfolio } = usePortfolioCalc();
  const { assets, loading: assetsLoading } = useAllAssets(user?.id);
  
  const [darkMode, setDarkMode] = useState(false);
  const [notifications, setNotifications] = useState(true);
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [loading, setLoading] = useState(true);
  const [portfolioData, setPortfolioData] = useState<any>(null);
  const [userCreatedAt, setUserCreatedAt] = useState<string | null>(null);
  
  // Modal states
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  useEffect(() => {
    if (user?.id) {
      fetchUserData();
      fetchPortfolioData();
    }
  }, [user]);

  const fetchUserData = async () => {
    try {
      // Fetch user metadata from auth.users
      const { data: userData, error } = await supabase.auth.getUser();
      
      if (userData?.user?.created_at) {
        setUserCreatedAt(userData.user.created_at);
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
    }
  };

  const fetchPortfolioData = async () => {
    try {
      setLoading(true);
      const portfolio = await calculatePortfolio();
      setPortfolioData(portfolio);
    } catch (error) {
      console.error("Error fetching portfolio data:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatMemberSince = (dateString: string | null) => {
    if (!dateString) return "Member since 2024";
    
    const date = new Date(dateString);
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const year = date.getFullYear();
    return `Member since ${month} ${year}`;
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const sendTestEmail = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('send-email', {
        body: {
          to: user?.email,
          subject: 'Test Email Alert',
          message: 'This is a test email from your Investment Tracker app. If you receive this, your email alerts are working correctly!',
        }
      });

      if (error) {
        Alert.alert('Error', 'Failed to send test email');
      } else {
        Alert.alert('Success', 'Test email sent successfully!');
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to send test email');
    }
  };

  const sendTestSMS = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('send-sms', {
        body: {
          to: user?.phone || '+1234567890',
          message: 'This is a test SMS from your Investment Tracker app. If you receive this, your SMS alerts are working correctly!',
        }
      });

      if (error) {
        Alert.alert('Error', 'Failed to send test SMS');
      } else {
        Alert.alert('Success', 'Test SMS sent successfully!');
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to send test SMS');
    }
  };

  const showSuccessMessage = (title: string, message: string) => {
    Alert.alert(
      title,
      message,
      [{ text: "OK", style: "default" }]
    );
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      router.replace("/(auth)/login");
    } catch (error) {
      Alert.alert("Error", "Failed to sign out");
    }
  };

  const menuItems = [
    {
      icon: User,
      title: "Edit Profile",
      subtitle: "Update your personal information",
      onPress: () => router.push("/(tabs)/edit-profile"),
    },
    {
      icon: Mail,
      title: "Email Notifications",
      subtitle: emailAlerts ? "Enabled" : "Disabled",
      onPress: () => setEmailAlerts(!emailAlerts),
      rightElement: (
        <Switch
          value={emailAlerts}
          onValueChange={setEmailAlerts}
          trackColor={{ false: "#e5e7eb", true: "#10b981" }}
          thumbColor={emailAlerts ? "#ffffff" : "#ffffff"}
        />
      ),
    },
    {
      icon: MessageSquare,
      title: "SMS Notifications",
      subtitle: smsAlerts ? "Enabled" : "Disabled",
      onPress: () => setSmsAlerts(!smsAlerts),
      rightElement: (
        <Switch
          value={smsAlerts}
          onValueChange={setSmsAlerts}
          trackColor={{ false: "#e5e7eb", true: "#10b981" }}
          thumbColor={smsAlerts ? "#ffffff" : "#ffffff"}
        />
      ),
    },
    {
      icon: Bell,
      title: "Push Notifications",
      subtitle: notifications ? "Enabled" : "Disabled",
      onPress: () => setNotifications(!notifications),
      rightElement: (
        <Switch
          value={notifications}
          onValueChange={setNotifications}
          trackColor={{ false: "#e5e7eb", true: "#10b981" }}
          thumbColor={notifications ? "#ffffff" : "#ffffff"}
        />
      ),
    },
    {
      icon: Moon,
      title: "Dark Mode",
      subtitle: darkMode ? "Enabled" : "Disabled",
      onPress: () => setDarkMode(!darkMode),
      rightElement: (
        <Switch
          value={darkMode}
          onValueChange={setDarkMode}
          trackColor={{ false: "#e5e7eb", true: "#10b981" }}
          thumbColor={darkMode ? "#ffffff" : "#ffffff"}
        />
      ),
    },
    {
      icon: Globe,
      title: "Language",
      subtitle: "English",
      onPress: () => {},
      rightElement: <ChevronRight size={20} color="#9ca3af" />,
    },
    {
      icon: Shield,
      title: "Privacy & Security",
      subtitle: "Manage your privacy settings",
      onPress: () => setShowPrivacyModal(true),
      rightElement: <ChevronRight size={20} color="#9ca3af" />,
    },
    {
      icon: Bell,
      title: "Portfolio Digest",
      subtitle: "View portfolio summaries and insights",
      onPress: () => router.push("/portfolio-digest"),
      rightElement: <ChevronRight size={20} color="#9ca3af" />,
    },
    {
      icon: Bell,
      title: "Alert Settings",
      subtitle: "Configure email and SMS alerts",
      onPress: () => router.push("/alert-settings"),
      rightElement: <ChevronRight size={20} color="#9ca3af" />,
    },
    {
      icon: HelpCircle,
      title: "Help & Support",
      subtitle: "Get help with the app",
      onPress: () => setShowHelpModal(true),
      rightElement: <ChevronRight size={20} color="#9ca3af" />,
    },
    {
      icon: Settings,
      title: "App Settings",
      subtitle: "SMTP configuration and preferences",
      onPress: () => setShowSettingsModal(true),
      rightElement: <ChevronRight size={20} color="#9ca3af" />,
    },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: darkMode ? "#1a1a1a" : "#f9fafb" }}>
      <Header 
        title="Profile" 
        showBackButton={true}
        rightAction={
          <TouchableOpacity
            onPress={() => showSuccessMessage("Profile Updated", "Your profile has been successfully updated!")}
            style={{
              backgroundColor: "#10b981",
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 8,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <CheckCircle size={16} color="#ffffff" />
            <Text
              style={{
                fontSize: 14,
                fontWeight: "600",
                color: "#ffffff",
                marginLeft: 6,
              }}
            >
              Save
            </Text>
          </TouchableOpacity>
        }
      />
      
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingBottom: insets.bottom + 20,
        }}
      >
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarContainer}>
            <AssetImage
              symbol={user?.email?.split("@")[0]?.toUpperCase() || "USER"}
              name={user?.email?.split("@")[0] || "User"}
              size={80}
            />
            <View style={styles.statusIndicators}>
              <View style={[styles.statusDot, { backgroundColor: emailAlerts ? "#10b981" : "#d1d5db" }]} />
              <View style={[styles.statusDot, { backgroundColor: smsAlerts ? "#10b981" : "#d1d5db" }]} />
              <View style={[styles.statusDot, { backgroundColor: notifications ? "#10b981" : "#d1d5db" }]} />
            </View>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>
              {user?.email?.split("@")[0]?.toUpperCase() || "USER"}
            </Text>
            <Text style={styles.profileEmail}>{user?.email}</Text>
            <View style={styles.memberSince}>
              <Info size={12} color="#6b7280" />
              <Text style={styles.memberSinceText}>{formatMemberSince(userCreatedAt)}</Text>
            </View>
          </View>
        </View>

        {/* Account Overview */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Phone size={20} color="#6b7280" />
            <Text style={styles.sectionTitle}>Account Overview</Text>
          </View>
          {loading ? (
            <View style={{ padding: 20, alignItems: "center" }}>
              <ActivityIndicator size="small" color="#10b981" />
            </View>
          ) : (
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{assets.length}</Text>
                <Text style={styles.statLabel}>Total Assets</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>
                  {portfolioData ? formatCurrency(portfolioData.netWorth) : "$0"}
                </Text>
                <Text style={styles.statLabel}>Net Worth</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[
                  styles.statNumber,
                  { 
                    color: portfolioData?.totalReturn >= 0 ? "#10b981" : "#ef4444",
                    fontSize: 20,
                  }
                ]}>
                  {portfolioData?.totalReturn >= 0 ? "+" : ""}
                  {portfolioData ? formatCurrency(portfolioData.totalReturn) : "$0"}
                </Text>
                <Text style={styles.statLabel}>Total Return</Text>
              </View>
            </View>
          )}
        </View>

        {/* Notification Preferences */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Bell size={20} color="#6b7280" />
            <Text style={styles.sectionTitle}>Notification Preferences</Text>
          </View>
          <View style={styles.preferenceList}>
            <View style={styles.preferenceItem}>
              <View style={styles.preferenceLeft}>
                <Mail size={20} color="#6b7280" />
                <View style={styles.preferenceText}>
                  <Text style={styles.preferenceTitle}>Email Alerts</Text>
                  <Text style={styles.preferenceDesc}>Get notified via email</Text>
                </View>
              </View>
              <Switch
                value={emailAlerts}
                onValueChange={setEmailAlerts}
                trackColor={{ false: "#e5e7eb", true: "#10b981" }}
                thumbColor={emailAlerts ? "#ffffff" : "#ffffff"}
              />
            </View>
            
            <View style={styles.preferenceItem}>
              <View style={styles.preferenceLeft}>
                <MessageSquare size={20} color="#6b7280" />
                <View style={styles.preferenceText}>
                  <Text style={styles.preferenceTitle}>SMS Alerts</Text>
                  <Text style={styles.preferenceDesc}>Get notified via SMS</Text>
                </View>
              </View>
              <Switch
                value={smsAlerts}
                onValueChange={setSmsAlerts}
                trackColor={{ false: "#e5e7eb", true: "#10b981" }}
                thumbColor={smsAlerts ? "#ffffff" : "#ffffff"}
              />
            </View>

            <View style={styles.preferenceItem}>
              <View style={styles.preferenceLeft}>
                <Smartphone size={20} color="#6b7280" />
                <View style={styles.preferenceText}>
                  <Text style={styles.preferenceTitle}>Push Notifications</Text>
                  <Text style={styles.preferenceDesc}>In-app notifications</Text>
                </View>
              </View>
              <Switch
                value={notifications}
                onValueChange={setNotifications}
                trackColor={{ false: "#e5e7eb", true: "#10b981" }}
                thumbColor={notifications ? "#ffffff" : "#ffffff"}
              />
            </View>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <AlertTriangle size={20} color="#6b7280" />
            <Text style={styles.sectionTitle}>Alert Actions</Text>
          </View>
          <View style={styles.alertOptions}>
            <TouchableOpacity
              style={styles.alertOption}
              onPress={() => router.push("/alert-settings")}
            >
              <Bell size={20} color="#10b981" />
              <Text style={styles.alertOptionText}>Configure Alerts</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.alertOption}
              onPress={() => setShowSettingsModal(true)}
            >
              <Mail size={20} color="#3b82f6" />
              <Text style={styles.alertOptionText}>Email Settings</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Menu Items */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Settings size={20} color="#6b7280" />
            <Text style={styles.sectionTitle}>Settings</Text>
          </View>
          <View style={styles.menuList}>
            {menuItems.slice(8).map((item, index) => (
              <TouchableOpacity
                key={index}
                style={styles.menuItem}
                onPress={item.onPress}
              >
                <View style={styles.menuItemLeft}>
                  <View style={styles.menuIcon}>
                    <item.icon size={20} color="#6b7280" />
                  </View>
                  <View style={styles.menuText}>
                    <Text style={styles.menuTitle}>{item.title}</Text>
                    <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
                  </View>
                </View>
                {item.rightElement}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Sign Out Button */}
        <View style={styles.signOutSection}>
          <TouchableOpacity
            style={styles.signOutButton}
            onPress={handleSignOut}
          >
            <LogOut size={20} color="#ef4444" />
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Privacy & Security Modal */}
      <Modal
        visible={showPrivacyModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={{ flex: 1, backgroundColor: darkMode ? "#1a1a1a" : "#f9fafb" }}>
          <Header 
            title="Privacy & Security" 
            showBackButton={true}
            rightAction={
              <TouchableOpacity 
                onPress={() => setShowPrivacyModal(false)}
                style={{
                  padding: 8,
                  borderRadius: 8,
                  marginRight: -8,
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <X size={24} color={darkMode ? "#ffffff" : "#111827"} />
              </TouchableOpacity>
            }
          />
          <PrivacySettings darkMode={darkMode} />
        </View>
      </Modal>

      {/* Help & Support Modal */}
      <Modal
        visible={showHelpModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={{ flex: 1, backgroundColor: darkMode ? "#1a1a1a" : "#f9fafb" }}>
          <Header 
            title="Help & Support" 
            showBackButton={true}
            rightAction={
              <TouchableOpacity 
                onPress={() => setShowHelpModal(false)}
                style={{
                  padding: 8,
                  borderRadius: 8,
                  marginRight: -8,
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <X size={24} color={darkMode ? "#ffffff" : "#111827"} />
              </TouchableOpacity>
            }
          />
          <HelpSupport darkMode={darkMode} />
        </View>
      </Modal>

      {/* Settings Modal */}
      <Modal
        visible={showSettingsModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={{ flex: 1, backgroundColor: darkMode ? "#1a1a1a" : "#f9fafb" }}>
          <Header 
            title="Settings" 
            showBackButton={true}
            rightAction={
              <TouchableOpacity 
                onPress={() => setShowSettingsModal(false)}
                style={{
                  padding: 8,
                  borderRadius: 8,
                  marginRight: -8,
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <X size={24} color={darkMode ? "#ffffff" : "#111827"} />
              </TouchableOpacity>
            }
          />
          <AppSettings darkMode={darkMode} />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 20,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  } as ViewStyle,
  avatarContainer: {
    alignItems: "center",
  } as ViewStyle,
  statusIndicators: {
    flexDirection: "row",
    marginTop: 8,
    gap: 6,
  } as ViewStyle,
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  } as ViewStyle,
  profileInfo: {
    flex: 1,
    alignItems: "center",
  } as ViewStyle,
  profileName: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  } as TextStyle,
  profileEmail: {
    fontSize: 14,
    color: "#6b7280",
    textAlign: "center",
  } as TextStyle,
  memberSince: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    gap: 4,
  } as ViewStyle,
  memberSinceText: {
    fontSize: 12,
    color: "#6b7280",
  } as TextStyle,
  sectionCard: {
    backgroundColor: "#ffffff",
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 12,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  } as ViewStyle,
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 8,
  } as ViewStyle,
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  } as TextStyle,
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: 16,
  } as ViewStyle,
  statItem: {
    alignItems: "center",
  } as ViewStyle,
  statNumber: {
    fontSize: 24,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  } as TextStyle,
  statLabel: {
    fontSize: 12,
    color: "#6b7280",
    textAlign: "center",
  } as TextStyle,
  preferenceList: {
    gap: 16,
  } as ViewStyle,
  preferenceItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  } as ViewStyle,
  preferenceLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 12,
  } as ViewStyle,
  preferenceText: {
    flex: 1,
  } as ViewStyle,
  preferenceTitle: {
    fontSize: 14,
    fontWeight: "500",
    color: "#111827",
    marginBottom: 2,
  } as TextStyle,
  preferenceDesc: {
    fontSize: 12,
    color: "#6b7280",
  } as TextStyle,
  alertOptions: {
    gap: 12,
  } as ViewStyle,
  alertOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: "#f8fafc",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  } as ViewStyle,
  alertOptionText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#10b981",
    marginLeft: 12,
  } as TextStyle,
  menuList: {
    gap: 0,
  } as ViewStyle,
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  } as ViewStyle,
  menuItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 12,
  } as ViewStyle,
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f3f4f6",
    justifyContent: "center",
    alignItems: "center",
  } as ViewStyle,
  menuText: {
    flex: 1,
  } as ViewStyle,
  menuTitle: {
    fontSize: 14,
    fontWeight: "500",
    color: "#111827",
    marginBottom: 2,
  } as TextStyle,
  menuSubtitle: {
    fontSize: 12,
    color: "#6b7280",
  } as TextStyle,
  signOutSection: {
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 40,
  } as ViewStyle,
  signOutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#ef4444",
    borderRadius: 8,
    padding: 16,
    gap: 8,
  } as ViewStyle,
  signOutText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#ef4444",
  } as TextStyle,
});
