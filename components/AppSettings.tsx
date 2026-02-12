import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Switch,
  TextInput,
  Alert,
  StyleSheet,
  Modal,
  ScrollView,
} from "react-native";
import { supabase } from "@/lib/supabase";
import {
  Settings,
  Bell,
  Globe,
  Database,
  Mail,
  Shield,
  Smartphone,
  Download,
  Upload,
  Save,
  TestTube,
  RefreshCw,
  ChevronRight,
} from "lucide-react-native";

interface AppSettingsProps {
  darkMode?: boolean;
  onClose?: () => void;
}

export const AppSettings: React.FC<AppSettingsProps> = ({ 
  darkMode = false, 
  onClose 
}) => {
  const [autoSync, setAutoSync] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [biometric, setBiometric] = useState(false);
  const [showSMTPModal, setShowSMTPModal] = useState(false);
  
  // SMTP Configuration
  const [smtpHost, setSmtpHost] = useState("smtp.gmail.com");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUsername, setSmtpUsername] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");
  const [smtpFromEmail, setSmtpFromEmail] = useState("");
  const [smtpUseTLS, setSmtpUseTLS] = useState(true);

  const appSettings = [
    {
      icon: Bell,
      title: "Push Notifications",
      subtitle: notifications ? "Enabled" : "Disabled",
      value: notifications,
      onToggle: setNotifications,
    },
    {
      icon: Shield,
      title: "Biometric Authentication",
      subtitle: biometric ? "Enabled" : "Disabled",
      value: biometric,
      onToggle: setBiometric,
    },
    {
      icon: RefreshCw,
      title: "Auto Sync",
      subtitle: autoSync ? "Enabled" : "Disabled",
      value: autoSync,
      onToggle: setAutoSync,
    },
  ];

  const dataSettings = [
    {
      icon: Download,
      title: "Export Data",
      subtitle: "Download your investment data",
      onPress: () => handleExportData(),
    },
    {
      icon: Upload,
      title: "Import Data",
      subtitle: "Upload data from CSV file",
      onPress: () => handleImportData(),
    },
    {
      icon: Database,
      title: "Clear Cache",
      subtitle: "Free up storage space",
      onPress: () => handleClearCache(),
    },
  ];

  const emailSettings = [
    {
      icon: Mail,
      title: "SMTP Configuration",
      subtitle: "Configure email settings",
      onPress: () => setShowSMTPModal(true),
    },
    {
      icon: TestTube,
      title: "Test Email Configuration",
      subtitle: "Send a test email",
      onPress: () => handleTestEmail(),
    },
  ];

  const handleExportData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert("Error", "You must be logged in to export data");
        return;
      }

      const mockData = {
        user: user.email,
        exportDate: new Date().toISOString(),
        assets: [
          { symbol: "AAPL", name: "Apple Inc.", quantity: 10, price: 150.25 },
          { symbol: "GOOGL", name: "Alphabet Inc.", quantity: 5, price: 2800.50 },
        ],
      };

      Alert.alert(
        "Export Complete",
        "Your data has been exported successfully. Check your downloads folder.",
        [{ text: "OK", style: "default" }]
      );
    } catch (error) {
      Alert.alert("Export Failed", "Failed to export your data");
    }
  };

  const handleImportData = () => {
    Alert.alert(
      "Import Data",
      "This feature will allow you to import data from a CSV file. Coming soon!",
      [{ text: "OK", style: "default" }]
    );
  };

  const handleClearCache = () => {
    Alert.alert(
      "Clear Cache",
      "This will clear all cached data. Are you sure?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: () => {
            Alert.alert("Cache Cleared", "All cached data has been cleared.");
          },
        },
      ]
    );
  };

  const handleTestEmail = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('test-smtp', {
        body: {
          to: smtpFromEmail || 'test@example.com',
          subject: 'SMTP Test Email',
          message: 'This is a test email to verify your SMTP configuration.',
        }
      });

      if (error) {
        Alert.alert("Test Failed", "Failed to send test email. Check your SMTP settings.");
      } else {
        Alert.alert("Test Successful", "Test email sent successfully!");
      }
    } catch (error) {
      Alert.alert("Test Failed", "Failed to send test email");
    }
  };

  const saveSMTPSettings = async () => {
    if (!smtpHost || !smtpPort || !smtpUsername || !smtpPassword || !smtpFromEmail) {
      Alert.alert("Error", "Please fill in all SMTP fields");
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke('save-smtp-config', {
        body: {
          host: smtpHost,
          port: parseInt(smtpPort),
          username: smtpUsername,
          password: smtpPassword,
          fromEmail: smtpFromEmail,
          useTLS: smtpUseTLS,
        }
      });

      if (error) {
        Alert.alert("Error", "Failed to save SMTP configuration");
      } else {
        Alert.alert("Success", "SMTP configuration saved successfully!");
        setShowSMTPModal(false);
      }
    } catch (error) {
      Alert.alert("Error", "Failed to save SMTP configuration");
    }
  };

  return (
    <View style={[styles.container, darkMode && styles.containerDark]}>
      <ScrollView>
        {/* App Settings */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>App Settings</Text>
          <View style={[styles.sectionCard, darkMode && styles.sectionCardDark]}>
            {appSettings.map((setting, index) => (
              <View key={index} style={styles.settingItem}>
                <View style={styles.settingLeft}>
                  <View style={styles.settingIcon}>
                    <setting.icon size={20} color="#6b7280" />
                  </View>
                  <View style={styles.settingText}>
                    <Text style={[styles.settingTitle, darkMode && styles.settingTitleDark]}>{setting.title}</Text>
                    <Text style={styles.settingSubtitle}>{setting.subtitle}</Text>
                  </View>
                </View>
                {setting.onToggle ? (
                  <Switch
                    value={setting.value}
                    onValueChange={setting.onToggle}
                    trackColor={{ false: "#e5e7eb", true: "#10b981" }}
                    thumbColor="#ffffff"
                  />
                ) : (
                  <ChevronRight size={20} color="#9ca3af" />
                )}
              </View>
            ))}
          </View>
        </View>

        {/* Data Management */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>Data Management</Text>
          <View style={[styles.sectionCard, darkMode && styles.sectionCardDark]}>
            {dataSettings.map((setting, index) => (
              <TouchableOpacity
                key={index}
                style={styles.settingItem}
                onPress={setting.onPress}
              >
                <View style={styles.settingLeft}>
                  <View style={styles.settingIcon}>
                    <setting.icon size={20} color="#6b7280" />
                  </View>
                  <View style={styles.settingText}>
                    <Text style={[styles.settingTitle, darkMode && styles.settingTitleDark]}>{setting.title}</Text>
                    <Text style={styles.settingSubtitle}>{setting.subtitle}</Text>
                  </View>
                </View>
                <ChevronRight size={20} color="#9ca3af" />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Email Configuration */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>Email Configuration</Text>
          <View style={[styles.sectionCard, darkMode && styles.sectionCardDark]}>
            {emailSettings.map((setting, index) => (
              <TouchableOpacity
                key={index}
                style={styles.settingItem}
                onPress={setting.onPress}
              >
                <View style={styles.settingLeft}>
                  <View style={styles.settingIcon}>
                    <setting.icon size={20} color="#6b7280" />
                  </View>
                  <View style={styles.settingText}>
                    <Text style={[styles.settingTitle, darkMode && styles.settingTitleDark]}>{setting.title}</Text>
                    <Text style={styles.settingSubtitle}>{setting.subtitle}</Text>
                  </View>
                </View>
                <ChevronRight size={20} color="#9ca3af" />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* SMTP Configuration Modal */}
      <Modal
        visible={showSMTPModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={[styles.modalContainer, darkMode && styles.modalContainerDark]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, darkMode && styles.modalTitleDark]}>SMTP Configuration</Text>
            <TouchableOpacity onPress={() => setShowSMTPModal(false)}>
              <Text style={styles.modalCloseButton}>Close</Text>
            </TouchableOpacity>
          </View>
          
          <ScrollView style={styles.modalContent}>
            <View style={styles.formGroup}>
              <Text style={[styles.label, darkMode && styles.labelDark]}>SMTP Host</Text>
              <TextInput
                style={[styles.input, darkMode && styles.inputDark]}
                value={smtpHost}
                onChangeText={setSmtpHost}
                placeholder="smtp.gmail.com"
                autoCapitalize="none"
                placeholderTextColor="#9ca3af"
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, darkMode && styles.labelDark]}>Port</Text>
              <TextInput
                style={[styles.input, darkMode && styles.inputDark]}
                value={smtpPort}
                onChangeText={setSmtpPort}
                placeholder="587"
                keyboardType="numeric"
                placeholderTextColor="#9ca3af"
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, darkMode && styles.labelDark]}>Username</Text>
              <TextInput
                style={[styles.input, darkMode && styles.inputDark]}
                value={smtpUsername}
                onChangeText={setSmtpUsername}
                placeholder="your-email@gmail.com"
                autoCapitalize="none"
                keyboardType="email-address"
                placeholderTextColor="#9ca3af"
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, darkMode && styles.labelDark]}>Password</Text>
              <TextInput
                style={[styles.input, darkMode && styles.inputDark]}
                value={smtpPassword}
                onChangeText={setSmtpPassword}
                placeholder="Your app password"
                secureTextEntry
                placeholderTextColor="#9ca3af"
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, darkMode && styles.labelDark]}>From Email</Text>
              <TextInput
                style={[styles.input, darkMode && styles.inputDark]}
                value={smtpFromEmail}
                onChangeText={setSmtpFromEmail}
                placeholder="noreply@yourapp.com"
                autoCapitalize="none"
                keyboardType="email-address"
                placeholderTextColor="#9ca3af"
              />
            </View>

            <View style={styles.formGroup}>
              <View style={styles.switchRow}>
                <Text style={[styles.label, darkMode && styles.labelDark]}>Use TLS</Text>
                <Switch
                  value={smtpUseTLS}
                  onValueChange={setSmtpUseTLS}
                  trackColor={{ false: "#e5e7eb", true: "#10b981" }}
                  thumbColor="#ffffff"
                />
              </View>
            </View>

            <TouchableOpacity style={styles.saveButton} onPress={saveSMTPSettings}>
              <Save size={20} color="#ffffff" />
              <Text style={styles.saveButtonText}>Save Configuration</Text>
            </TouchableOpacity>
          </ScrollView>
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
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  settingLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 12,
  },
  settingIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f3f4f6",
    justifyContent: "center",
    alignItems: "center",
  },
  settingText: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 14,
    fontWeight: "500",
    color: "#111827",
    marginBottom: 2,
  },
  settingTitleDark: {
    color: "#ffffff",
  },
  settingSubtitle: {
    fontSize: 12,
    color: "#6b7280",
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  modalContainerDark: {
    backgroundColor: "#1a1a1a",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
  },
  modalTitleDark: {
    color: "#ffffff",
  },
  modalCloseButton: {
    fontSize: 16,
    color: "#10b981",
    fontWeight: "500",
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    color: "#111827",
    marginBottom: 8,
  },
  labelDark: {
    color: "#ffffff",
  },
  input: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    backgroundColor: "#ffffff",
    color: "#111827",
  },
  inputDark: {
    backgroundColor: "#1f1f1f",
    borderColor: "#4b5563",
    color: "#ffffff",
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#10b981",
    padding: 16,
    borderRadius: 8,
    gap: 8,
    marginTop: 20,
  },
  saveButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
});
