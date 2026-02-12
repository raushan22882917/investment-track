import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Switch,
  StyleSheet,
  Alert,
} from "react-native";
import {
  Shield,
  Lock,
  Eye,
  Database,
  Smartphone,
  Mail,
  Globe,
  FileText,
  ChevronRight,
} from "lucide-react-native";

interface PrivacySettingsProps {
  darkMode?: boolean;
  onClose?: () => void;
}

export const PrivacySettings: React.FC<PrivacySettingsProps> = ({ 
  darkMode = false, 
  onClose 
}) => {
  const [twoFactorAuth, setTwoFactorAuth] = useState(false);
  const [biometricAuth, setBiometricAuth] = useState(false);
  const [dataSharing, setDataSharing] = useState(false);
  const [analytics, setAnalytics] = useState(true);
  const [marketingEmails, setMarketingEmails] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);

  const privacyOptions = [
    {
      icon: Lock,
      title: "Two-Factor Authentication",
      subtitle: "Add an extra layer of security to your account",
      value: twoFactorAuth,
      onToggle: setTwoFactorAuth,
    },
    {
      icon: Smartphone,
      title: "Biometric Authentication",
      subtitle: "Use fingerprint or Face ID to sign in",
      value: biometricAuth,
      onToggle: setBiometricAuth,
    },
    {
      icon: Eye,
      title: "Show Passwords",
      subtitle: "Display passwords when typing",
      value: showPasswords,
      onToggle: setShowPasswords,
    },
  ];

  const dataOptions = [
    {
      icon: Database,
      title: "Data Sharing",
      subtitle: "Share anonymized data to improve services",
      value: dataSharing,
      onToggle: setDataSharing,
    },
    {
      icon: Globe,
      title: "Analytics",
      subtitle: "Help us understand how you use the app",
      value: analytics,
      onToggle: setAnalytics,
    },
    {
      icon: Mail,
      title: "Marketing Emails",
      subtitle: "Receive updates and promotional content",
      value: marketingEmails,
      onToggle: setMarketingEmails,
    },
  ];

  const legalOptions = [
    {
      icon: FileText,
      title: "Privacy Policy",
      subtitle: "Learn how we protect your data",
      onPress: () => Alert.alert("Privacy Policy", "Privacy policy content here..."),
    },
    {
      icon: FileText,
      title: "Terms of Service",
      subtitle: "Read our terms and conditions",
      onPress: () => Alert.alert("Terms of Service", "Terms of service content here..."),
    },
    {
      icon: FileText,
      title: "Data Processing Agreement",
      subtitle: "Understand our data processing practices",
      onPress: () => Alert.alert("Data Processing", "Data processing agreement here..."),
    },
  ];

  const handleDeleteAccount = () => {
    Alert.alert(
      "Delete Account",
      "This action cannot be undone. All your data will be permanently deleted.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            Alert.alert("Account Deleted", "Your account has been permanently deleted.");
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, darkMode && styles.containerDark]}>
      {/* Security Settings */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>Security</Text>
        <View style={[styles.sectionCard, darkMode && styles.sectionCardDark]}>
          {privacyOptions.map((option, index) => (
            <View key={index} style={styles.optionItem}>
              <View style={styles.optionLeft}>
                <View style={styles.optionIcon}>
                  <option.icon size={20} color="#6b7280" />
                </View>
                <View style={styles.optionText}>
                  <Text style={[styles.optionTitle, darkMode && styles.optionTitleDark]}>{option.title}</Text>
                  <Text style={styles.optionSubtitle}>{option.subtitle}</Text>
                </View>
              </View>
              <Switch
                value={option.value}
                onValueChange={option.onToggle}
                trackColor={{ false: "#e5e7eb", true: "#10b981" }}
                thumbColor="#ffffff"
              />
            </View>
          ))}
        </View>
      </View>

      {/* Data & Privacy */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>Data & Privacy</Text>
        <View style={[styles.sectionCard, darkMode && styles.sectionCardDark]}>
          {dataOptions.map((option, index) => (
            <View key={index} style={styles.optionItem}>
              <View style={styles.optionLeft}>
                <View style={styles.optionIcon}>
                  <option.icon size={20} color="#6b7280" />
                </View>
                <View style={styles.optionText}>
                  <Text style={[styles.optionTitle, darkMode && styles.optionTitleDark]}>{option.title}</Text>
                  <Text style={styles.optionSubtitle}>{option.subtitle}</Text>
                </View>
              </View>
              <Switch
                value={option.value}
                onValueChange={option.onToggle}
                trackColor={{ false: "#e5e7eb", true: "#10b981" }}
                thumbColor="#ffffff"
              />
            </View>
          ))}
        </View>
      </View>

      {/* Legal Documents */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>Legal</Text>
        <View style={[styles.sectionCard, darkMode && styles.sectionCardDark]}>
          {legalOptions.map((option, index) => (
            <TouchableOpacity
              key={index}
              style={styles.optionItem}
              onPress={option.onPress}
            >
              <View style={styles.optionLeft}>
                <View style={styles.optionIcon}>
                  <option.icon size={20} color="#6b7280" />
                </View>
                <View style={styles.optionText}>
                  <Text style={[styles.optionTitle, darkMode && styles.optionTitleDark]}>{option.title}</Text>
                  <Text style={styles.optionSubtitle}>{option.subtitle}</Text>
                </View>
              </View>
              <ChevronRight size={20} color="#9ca3af" />
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Danger Zone */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>Danger Zone</Text>
        <View style={[styles.dangerCard, darkMode && styles.dangerCardDark]}>
          <TouchableOpacity
            style={styles.dangerButton}
            onPress={handleDeleteAccount}
          >
            <Text style={styles.dangerButtonText}>Delete Account</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9fafb",
  },
  containerDark: {
    backgroundColor: "#1a1a1a",
  },
  section: {
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginHorizontal: 20,
    marginBottom: 12,
  },
  sectionTitleDark: {
    color: "#ffffff",
  },
  sectionCard: {
    backgroundColor: "#ffffff",
    marginHorizontal: 20,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionCardDark: {
    backgroundColor: "#2d2d2d",
  },
  optionItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  optionLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 12,
  },
  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f3f4f6",
    justifyContent: "center",
    alignItems: "center",
  },
  optionText: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 14,
    fontWeight: "500",
    color: "#111827",
    marginBottom: 2,
  },
  optionTitleDark: {
    color: "#ffffff",
  },
  optionSubtitle: {
    fontSize: 12,
    color: "#6b7280",
  },
  dangerCard: {
    backgroundColor: "#ffffff",
    marginHorizontal: 20,
    borderRadius: 12,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: "#fecaca",
  },
  dangerCardDark: {
    backgroundColor: "#2d2d2d",
    borderColor: "#991b1b",
  },
  dangerButton: {
    backgroundColor: "#ef4444",
    padding: 16,
    borderRadius: 8,
    alignItems: "center",
  },
  dangerButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
});
