import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Alert,
  StyleSheet,
  ScrollView,
} from "react-native";
import { supabase } from "@/lib/supabase";
import {
  HelpCircle,
  MessageSquare,
  Mail,
  Phone,
  Book,
  FileText,
  Send,
  ChevronRight,
  Plus,
  Minus,
} from "lucide-react-native";

interface HelpSupportProps {
  darkMode?: boolean;
  onClose?: () => void;
}

export const HelpSupport: React.FC<HelpSupportProps> = ({ 
  darkMode = false, 
  onClose 
}) => {
  const [expandedFAQ, setExpandedFAQ] = useState<number | null>(null);
  const [supportMessage, setSupportMessage] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [supportSubject, setSupportSubject] = useState("");

  const faqs = [
    {
      question: "How do I add a new investment?",
      answer: "Go to the 'Add' tab and select the type of investment you want to add. You can add stocks, ETFs, crypto, forex, or fixed income assets.",
    },
    {
      question: "How are alerts configured?",
      answer: "Navigate to Profile > Alert Preferences to configure email, SMS, and push notifications. You can test each alert type from there.",
    },
    {
      question: "Is my financial data secure?",
      answer: "Yes, we use bank-level encryption and secure servers. Your data is encrypted both in transit and at rest.",
    },
    {
      question: "How do I delete my account?",
      answer: "Go to Profile > Privacy & Security > Danger Zone and tap 'Delete Account'. This action cannot be undone.",
    },
    {
      question: "Can I export my data?",
      answer: "Yes, go to Settings > Data Management and select 'Export Data'. You'll receive a CSV file with all your investment data.",
    },
  ];

  const quickActions = [
    {
      icon: Book,
      title: "User Guide",
      subtitle: "Complete guide to using the app",
      onPress: () => Alert.alert("User Guide", "User guide content here..."),
    },
    {
      icon: FileText,
      title: "API Documentation",
      subtitle: "For developers and integrations",
      onPress: () => Alert.alert("API Documentation", "API documentation here..."),
    },
    {
      icon: MessageSquare,
      title: "Community Forum",
      subtitle: "Connect with other users",
      onPress: () => Alert.alert("Community Forum", "Community forum link here..."),
    },
  ];

  const contactOptions = [
    {
      icon: Mail,
      title: "Email Support",
      subtitle: "support@investmenttracker.com",
      onPress: () => Alert.alert("Email Support", "Contact us at support@investmenttracker.com"),
    },
    {
      icon: Phone,
      title: "Phone Support",
      subtitle: "1-800-INVEST",
      onPress: () => Alert.alert("Phone Support", "Call us at 1-800-INVEST"),
    },
  ];

  const sendSupportRequest = async () => {
    if (!supportEmail || !supportSubject || !supportMessage) {
      Alert.alert("Error", "Please fill in all fields");
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke('send-support-email', {
        body: {
          to: 'support@investmenttracker.com',
          from: supportEmail,
          subject: `Support Request: ${supportSubject}`,
          message: supportMessage,
          userEmail: supportEmail,
        }
      });

      if (error) {
        Alert.alert("Error", "Failed to send support request");
      } else {
        Alert.alert("Success", "Your support request has been sent. We'll respond within 24 hours.");
        setSupportMessage("");
        setSupportSubject("");
        setSupportEmail("");
      }
    } catch (error) {
      Alert.alert("Error", "Failed to send support request");
    }
  };

  const toggleFAQ = (index: number) => {
    setExpandedFAQ(expandedFAQ === index ? null : index);
  };

  return (
    <ScrollView style={[styles.container, darkMode && styles.containerDark]}>
      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>Quick Actions</Text>
        <View style={[styles.sectionCard, darkMode && styles.sectionCardDark]}>
          {quickActions.map((action, index) => (
            <TouchableOpacity
              key={index}
              style={styles.actionItem}
              onPress={action.onPress}
            >
              <View style={styles.actionLeft}>
                <View style={styles.actionIcon}>
                  <action.icon size={20} color="#6b7280" />
                </View>
                <View style={styles.actionText}>
                  <Text style={[styles.actionTitle, darkMode && styles.actionTitleDark]}>{action.title}</Text>
                  <Text style={styles.actionSubtitle}>{action.subtitle}</Text>
                </View>
              </View>
              <ChevronRight size={20} color="#9ca3af" />
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* FAQs */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>Frequently Asked Questions</Text>
        <View style={[styles.sectionCard, darkMode && styles.sectionCardDark]}>
          {faqs.map((faq, index) => (
            <View key={index} style={styles.faqItem}>
              <TouchableOpacity
                style={styles.faqQuestion}
                onPress={() => toggleFAQ(index)}
              >
                <View style={styles.faqQuestionLeft}>
                  <Text style={[styles.faqQuestionText, darkMode && styles.faqQuestionTextDark]}>{faq.question}</Text>
                </View>
                {expandedFAQ === index ? (
                  <Minus size={20} color="#6b7280" />
                ) : (
                  <Plus size={20} color="#6b7280" />
                )}
              </TouchableOpacity>
              {expandedFAQ === index && (
                <View style={[styles.faqAnswer, darkMode && styles.faqAnswerDark]}>
                  <Text style={styles.faqAnswerText}>{faq.answer}</Text>
                </View>
              )}
            </View>
          ))}
        </View>
      </View>

      {/* Contact Support */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>Contact Support</Text>
        <View style={[styles.sectionCard, darkMode && styles.sectionCardDark]}>
          {contactOptions.map((option, index) => (
            <TouchableOpacity
              key={index}
              style={styles.actionItem}
              onPress={option.onPress}
            >
              <View style={styles.actionLeft}>
                <View style={styles.actionIcon}>
                  <option.icon size={20} color="#6b7280" />
                </View>
                <View style={styles.actionText}>
                  <Text style={[styles.actionTitle, darkMode && styles.actionTitleDark]}>{option.title}</Text>
                  <Text style={styles.actionSubtitle}>{option.subtitle}</Text>
                </View>
              </View>
              <ChevronRight size={20} color="#9ca3af" />
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Support Form */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>Send us a Message</Text>
        <View style={[styles.sectionCard, darkMode && styles.sectionCardDark]}>
          <View style={styles.formGroup}>
            <Text style={[styles.label, darkMode && styles.labelDark]}>Email</Text>
            <TextInput
              style={[styles.input, darkMode && styles.inputDark]}
              value={supportEmail}
              onChangeText={setSupportEmail}
              placeholder="your@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
              placeholderTextColor="#9ca3af"
            />
          </View>
          
          <View style={styles.formGroup}>
            <Text style={[styles.label, darkMode && styles.labelDark]}>Subject</Text>
            <TextInput
              style={[styles.input, darkMode && styles.inputDark]}
              value={supportSubject}
              onChangeText={setSupportSubject}
              placeholder="How can we help?"
              placeholderTextColor="#9ca3af"
            />
          </View>
          
          <View style={styles.formGroup}>
            <Text style={[styles.label, darkMode && styles.labelDark]}>Message</Text>
            <TextInput
              style={[styles.input, styles.textArea, darkMode && styles.inputDark]}
              value={supportMessage}
              onChangeText={setSupportMessage}
              placeholder="Describe your issue or question..."
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              placeholderTextColor="#9ca3af"
            />
          </View>
          
          <TouchableOpacity style={styles.sendButton} onPress={sendSupportRequest}>
            <Send size={20} color="#ffffff" />
            <Text style={styles.sendButtonText}>Send Message</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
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
  actionItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  actionLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 12,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f3f4f6",
    justifyContent: "center",
    alignItems: "center",
  },
  actionText: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: "500",
    color: "#111827",
    marginBottom: 2,
  },
  actionTitleDark: {
    color: "#ffffff",
  },
  actionSubtitle: {
    fontSize: 12,
    color: "#6b7280",
  },
  faqItem: {
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  faqQuestion: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
  },
  faqQuestionLeft: {
    flex: 1,
    paddingRight: 16,
  },
  faqQuestionText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#111827",
  },
  faqQuestionTextDark: {
    color: "#ffffff",
  },
  faqAnswer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    backgroundColor: "#f9fafb",
  },
  faqAnswerDark: {
    backgroundColor: "#1f1f1f",
  },
  faqAnswerText: {
    fontSize: 13,
    color: "#6b7280",
    lineHeight: 18,
  },
  formGroup: {
    marginBottom: 16,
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
  textArea: {
    height: 100,
  },
  sendButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#10b981",
    padding: 16,
    borderRadius: 8,
    gap: 8,
  },
  sendButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
});
