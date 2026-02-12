import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useAutoPriceUpdates } from "@/utils/useAutoPriceUpdates";
import { useBackgroundTasks } from "@/utils/useBackgroundTasks";
import {
  Bot,
  X,
  MessageSquare,
  Send,
  Sparkles,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Shield,
  PieChart,
  Brain,
  Activity,
  Clock,
  Bell,
} from "lucide-react-native";

const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlnZnlkcnppbWZiYXh1cmZvd2hjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk5MzU3MTIsImV4cCI6MjA4NTUxMTcxMn0.cu1F20g0cOeK4fiwVRAMoqVkBjT-O2XCciuBdm8CHy0";

// Simple markdown parser for basic formatting
function parseMarkdown(text: string): string {
  return text
    // Replace **bold** with bold (remove the asterisks but keep the text)
    .replace(/\*\*(.*?)\*\*/g, '$1')
    // Replace *italic* with italic (remove the asterisks)
    .replace(/\*(.*?)\*/g, '$1')
    // Replace bullet points with proper spacing
    .replace(/^\* /gm, '• ')
    // Replace numbered lists
    .replace(/^\d+\. /gm, (match) => match + ' ')
    // Clean up extra spacing
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Function to render text with bold formatting
function renderFormattedText(text: string) {
  // Split by **bold** patterns
  const parts = text.split(/(\*\*.*?\*\*)/);
  
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      // Bold text
      return {
        key: index,
        text: part.slice(2, -2), // Remove ** from both ends
        bold: true
      };
    } else {
      // Regular text
      return {
        key: index,
        text: part,
        bold: false
      };
    }
  });
}

interface Message {
  role: "user" | "assistant";
  content: string;
  data?: any;
}

interface PortfolioContext {
  totalWorth: number;
  totalReturn: number;
  totalReturnPercent: number;
  assetCount: number;
  riskScore: number;
  diversificationScore: number;
  topAssets: Array<{
    name: string;
    value: number;
    type: string;
    return: number;
  }>;
  recentAlerts: Array<{
    title: string;
    message: string;
    severity: string;
  }>;
}

export function FloatingAIChat() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [hasWelcomed, setHasWelcomed] = useState(false);
  const [portfolioContext, setPortfolioContext] = useState<PortfolioContext | null>(null);
  const [showPortfolioContext, setShowPortfolioContext] = useState(true);
  const insets = useSafeAreaInsets();
  
  // Auto price updates
  const { 
    isMonitoring, 
    lastUpdate, 
    realTimePrices, 
    toggleMonitoring,
    createPriceAlert 
  } = useAutoPriceUpdates();
  
  // Background tasks
  const {
    isBackgroundEnabled,
    lastSync,
    enableBackgroundSync,
    disableBackgroundSync,
    forceSyncNow,
  } = useBackgroundTasks();

  // Add welcome message when chat opens for logged-in users
  useEffect(() => {
    if (isOpen && user && !hasWelcomed) {
      fetchPortfolioContext();
      const welcomeMessage: Message = {
        role: "assistant",
        content: `Hi ${user.email?.split('@')[0] || 'there'}! 👋\n\nI'm your AI investment assistant with real-time portfolio insights. I can help you:\n\n• Analyze your portfolio performance\n• Set up price alerts and notifications\n• Suggest diversification strategies\n• Monitor real-time price changes\n• Provide market insights\n\n${isMonitoring ? "🟢 Real-time monitoring is active" : "🔴 Real-time monitoring is off"}\n\nWhat would you like to know about your portfolio today?`
      };
      setMessages([welcomeMessage]);
      setHasWelcomed(true);
    } else if (!isOpen) {
      // Reset welcome state and clear messages when chat closes
      setHasWelcomed(false);
      setMessages([]);
    }
  }, [isOpen, user, hasWelcomed, isMonitoring]);

  const fetchPortfolioContext = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch portfolio data
      const { data: assets } = await supabase
        .from("assets")
        .select("*")
        .eq("user_id", user.id);

      // Fetch risk analysis
      let riskData = null;
      try {
        const { data: riskAnalysis } = await supabase.functions.invoke("risk-analysis");
        riskData = riskAnalysis;
      } catch (error) {
        console.warn("Risk analysis fetch failed:", error);
      }

      // Fetch recent alerts
      const { data: alerts } = await supabase
        .from("alert_history")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5);

      if (assets && assets.length > 0) {
        const totalWorth = assets.reduce((sum, asset) => 
          sum + Number(asset.current_value || asset.invested_amount || 0), 0);
        const totalInvested = assets.reduce((sum, asset) => 
          sum + Number(asset.invested_amount || 0), 0);
        const totalReturn = totalWorth - totalInvested;
        const totalReturnPercent = totalInvested > 0 ? (totalReturn / totalInvested) * 100 : 0;

        // Calculate top assets
        const assetReturns = assets.map(asset => ({
          name: asset.name,
          value: Number(asset.current_value || asset.invested_amount || 0),
          type: asset.type,
          return: Number(asset.current_value || asset.invested_amount || 0) - Number(asset.invested_amount || 0),
        })).sort((a, b) => b.value - a.value).slice(0, 5);

        setPortfolioContext({
          totalWorth,
          totalReturn,
          totalReturnPercent,
          assetCount: assets.length,
          riskScore: riskData?.overallRiskScore || 5,
          diversificationScore: riskData?.diversificationScore || 50,
          topAssets: assetReturns,
          recentAlerts: alerts?.map(alert => ({
            title: alert.title,
            message: alert.message,
            severity: alert.severity,
          })) || [],
        });
      }
    } catch (error) {
      console.error("Error fetching portfolio context:", error);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = { role: "user", content: input.trim() };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    setIsLoading(true);

    try {
      // Get user session for authentication
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      console.log("Session check:", { 
        hasSession: !!session, 
        hasUser: !!user,
        sessionError: sessionError?.message,
        userId: user?.id 
      });
      
      // Use anon key for Edge Function (it works in our tests)
      const authToken = SUPABASE_ANON_KEY;
      
      console.log("Auth token details:", {
        hasSessionToken: !!session?.access_token,
        hasAnonKey: !!SUPABASE_ANON_KEY,
        usingAnonKey: true,
        tokenLength: authToken?.length
      });
      
      if (!authToken) {
        console.error("No authentication token available");
        throw new Error("Authentication failed. Please log in.");
      }
      
      console.log("Calling AI copilot with userId:", user?.id);
      
      // Make direct HTTP request to bypass Supabase client issues
      const response = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/ai-copilot`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
          ...(SUPABASE_ANON_KEY && { 'apikey': SUPABASE_ANON_KEY }),
        },
        body: JSON.stringify({
          messages: newMessages,
          userId: user?.id,
          portfolioContext: portfolioContext,
          realTimePrices: realTimePrices,
          isMonitoring: isMonitoring,
        }),
      });

      const data = await response.json();
      const error = !response.ok ? { message: `HTTP ${response.status}: ${response.statusText}` } : null;

      console.log("AI copilot response:", { 
        hasData: !!data, 
        hasError: !!error,
        dataKeys: data ? Object.keys(data) : null,
        errorMessage: error?.message,
        errorDetails: error
      });

      // Check for errors
      if (error) {
        console.error("Edge function error:", error);
        throw new Error(error.message || "Edge function returned an error");
      }

      // Check if we got a response
      if (!data || !data.response) {
        console.error("No response from AI:", data);
        throw new Error("No response from AI service");
      }

      const assistantMessage: Message = {
        role: "assistant",
        content: data.response,
      };

      setMessages([...newMessages, assistantMessage]);
    } catch (error: any) {
      console.error("AI Chat error:", error);
      
      // Provide more helpful error messages
      let errorMessage = "Sorry, I couldn't process your request. Please try again.";
      
      if (error?.message?.includes("Not authenticated")) {
        errorMessage = "Please log in to use the AI assistant.";
      } else if (error?.message?.includes("Failed to fetch") || error?.message?.includes("Network")) {
        errorMessage = "Network error. Please check your internet connection and try again.";
      } else if (error?.message?.includes("timeout")) {
        errorMessage = "Request timed out. The AI is taking too long to respond. Please try again.";
      } else if (error?.message?.includes("401") || error?.message?.includes("unauthorized")) {
        errorMessage = "Authentication error. Please log out and log back in.";
      } else if (error?.message?.includes("Edge Function returned a non-2xx status code")) {
        errorMessage = "AI service error. Please try again in a moment.";
      } else if (error?.message) {
        // Include the actual error message for debugging
        errorMessage = `Error: ${error.message}. Please try again.`;
      }
      
      setMessages([
        ...newMessages,
        {
          role: "assistant",
          content: errorMessage,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const quickQuestions = [
    "What's in my portfolio?",
    "How is my portfolio performing?",
    "Which assets should I sell?",
    "Is my portfolio diversified?",
    "Set up price alerts",
    "Turn on real-time monitoring",
    "Enable background sync",
    "Generate portfolio digest",
  ];

  return (
    <>
      {/* Floating Button */}
      {!isOpen && (
        <TouchableOpacity
          onPress={() => setIsOpen(true)}
          style={{
            position: "absolute",
            bottom: 20,
            right: 20,
            width: 60,
            height: 60,
            borderRadius: 30,
            backgroundColor: "#8b5cf6",
            justifyContent: "center",
            alignItems: "center",
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 8,
            elevation: 8,
            zIndex: 1000,
          }}
        >
          <MessageSquare size={28} color="#ffffff" />
          <View
            style={{
              position: "absolute",
              top: -4,
              right: -4,
              width: 20,
              height: 20,
              borderRadius: 10,
              backgroundColor: isBackgroundEnabled ? "#10b981" : "#ef4444",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Clock size={12} color="#ffffff" />
          </View>
        </TouchableOpacity>
      )}

      {/* Chat Modal */}
      <Modal
        visible={isOpen}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setIsOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1, backgroundColor: "#f9fafb" }}
        >
          {/* Header */}
          <View
            style={{
              paddingTop: insets.top + 16,
              paddingHorizontal: 20,
              paddingBottom: 16,
              backgroundColor: "#8b5cf6",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: "rgba(255,255,255,0.2)",
                  justifyContent: "center",
                  alignItems: "center",
                  marginRight: 12,
                }}
              >
                <Brain size={20} color="#ffffff" />
              </View>
              <View>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: "bold",
                    color: "#ffffff",
                  }}
                >
                  AI Investment Assistant
                </Text>
                <Text style={{ fontSize: 12, color: "#ede9fe" }}>
                  {isBackgroundEnabled ? "🟢 Background sync active" : "🔴 Background sync off"}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TouchableOpacity
                onPress={isBackgroundEnabled ? disableBackgroundSync : enableBackgroundSync}
                style={{ 
                  padding: 8,
                  backgroundColor: isBackgroundEnabled ? "rgba(16,185,129,0.2)" : "rgba(239,68,68,0.2)",
                  borderRadius: 8
                }}
              >
                <Clock size={16} color={isBackgroundEnabled ? "#10b981" : "#ef4444"} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={forceSyncNow}
                style={{ 
                  padding: 8,
                  backgroundColor: "rgba(59,130,246,0.2)",
                  borderRadius: 8
                }}
              >
                <Activity size={16} color="#3b82f6" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setIsOpen(false)}
                style={{ padding: 8 }}
              >
                <X size={24} color="#ffffff" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Portfolio Context */}
          {portfolioContext && showPortfolioContext && (
            <View style={{
              margin: 16,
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
            }}>
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12, gap: 8 }}>
                <Brain size={16} color="#10b981" />
                <Text style={{ fontSize: 14, fontWeight: "600", color: "#111827", flex: 1 }}>
                  Portfolio Context
                </Text>
                <TouchableOpacity onPress={() => setShowPortfolioContext(false)}>
                  <X size={14} color="#6b7280" />
                </TouchableOpacity>
              </View>
              
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
                <View style={{ flexDirection: "column", alignItems: "center", minWidth: 80 }}>
                  <DollarSign size={14} color="#6b7280" />
                  <Text style={{ fontSize: 10, color: "#6b7280", marginTop: 2 }}>Total</Text>
                  <Text style={{ fontSize: 12, fontWeight: "600", color: "#111827" }}>
                    ${portfolioContext.totalWorth.toLocaleString()}
                  </Text>
                </View>
                
                <View style={{ flexDirection: "column", alignItems: "center", minWidth: 80 }}>
                  <TrendingUp size={14} color="#6b7280" />
                  <Text style={{ fontSize: 10, color: "#6b7280", marginTop: 2 }}>Return</Text>
                  <Text style={[
                    { fontSize: 12, fontWeight: "600" },
                    { color: portfolioContext.totalReturnPercent >= 0 ? "#10b981" : "#ef4444" }
                  ]}>
                    {portfolioContext.totalReturnPercent >= 0 ? "+" : ""}{portfolioContext.totalReturnPercent.toFixed(1)}%
                  </Text>
                </View>
                
                <View style={{ flexDirection: "column", alignItems: "center", minWidth: 80 }}>
                  <Shield size={14} color="#6b7280" />
                  <Text style={{ fontSize: 10, color: "#6b7280", marginTop: 2 }}>Risk</Text>
                  <Text style={[
                    { fontSize: 12, fontWeight: "600" },
                    { color: portfolioContext.riskScore >= 7 ? "#ef4444" : portfolioContext.riskScore >= 4 ? "#f59e0b" : "#10b981" }
                  ]}>
                    {portfolioContext.riskScore}/10
                  </Text>
                </View>
                
                <View style={{ flexDirection: "column", alignItems: "center", minWidth: 80 }}>
                  <PieChart size={14} color="#6b7280" />
                  <Text style={{ fontSize: 10, color: "#6b7280", marginTop: 2 }}>Diversity</Text>
                  <Text style={[
                    { fontSize: 12, fontWeight: "600" },
                    { color: portfolioContext.diversificationScore >= 70 ? "#10b981" : portfolioContext.diversificationScore >= 40 ? "#f59e0b" : "#ef4444" }
                  ]}>
                    {portfolioContext.diversificationScore}/100
                  </Text>
                </View>
              </View>
              
              {lastSync && (
                <Text style={{ fontSize: 10, color: "#6b7280", marginTop: 8 }}>
                  Last sync: {lastSync.toLocaleTimeString()}
                </Text>
              )}
            </View>
          )}

          {/* Messages */}
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{
              padding: 20,
              paddingBottom: 20,
            }}
          >
            {messages.length === 0 ? (
              <View style={{ alignItems: "center", paddingTop: 40 }}>
                <View
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: 40,
                    backgroundColor: "#ede9fe",
                    justifyContent: "center",
                    alignItems: "center",
                    marginBottom: 20,
                  }}
                >
                  <Brain size={40} color="#8b5cf6" />
                </View>
                <Text
                  style={{
                    fontSize: 20,
                    fontWeight: "bold",
                    color: "#111827",
                    marginBottom: 8,
                  }}
                >
                  How can I help?
                </Text>
                <Text
                  style={{
                    fontSize: 14,
                    color: "#6b7280",
                    textAlign: "center",
                    marginBottom: 24,
                  }}
                >
                  Ask me anything about your portfolio with real-time insights
                </Text>

                {/* Quick Questions */}
                <View style={{ width: "100%", gap: 8 }}>
                  {quickQuestions.map((question, index) => (
                    <TouchableOpacity
                      key={index}
                      onPress={() => setInput(question)}
                      style={{
                        backgroundColor: "#ffffff",
                        borderRadius: 12,
                        padding: 16,
                        borderWidth: 1,
                        borderColor: "#e5e7eb",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 14,
                          color: "#111827",
                          fontWeight: "500",
                        }}
                      >
                        {question}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ) : (
              <>
                {messages.map((msg, index) => (
                  <View
                    key={index}
                    style={{
                      marginBottom: 16,
                      alignItems: msg.role === "user" ? "flex-end" : "flex-start",
                    }}
                  >
                    <View
                      style={{
                        maxWidth: "80%",
                        backgroundColor:
                          msg.role === "user" ? "#8b5cf6" : "#ffffff",
                        borderRadius: 16,
                        padding: 16,
                        borderWidth: msg.role === "assistant" ? 1 : 0,
                        borderColor: "#e5e7eb",
                      }}
                    >
                      {msg.role === "assistant" ? (
                        renderFormattedText(parseMarkdown(msg.content)).map((part, i) => (
                          <Text
                            key={part.key}
                            style={{
                              fontSize: 14,
                              color: msg.role === "user" ? "#ffffff" : "#111827",
                              lineHeight: 20,
                              fontWeight: part.bold ? "bold" : "normal",
                            }}
                          >
                            {part.text}
                          </Text>
                        ))
                      ) : (
                        <Text
                          style={{
                            fontSize: 14,
                            color: msg.role === "user" ? "#ffffff" : "#111827",
                            lineHeight: 20,
                          }}
                        >
                          {msg.content}
                        </Text>
                      )}
                    </View>
                  </View>
                ))}
                {isLoading && (
                  <View
                    style={{
                      alignItems: "flex-start",
                      marginBottom: 16,
                    }}
                  >
                    <View
                      style={{
                        backgroundColor: "#ffffff",
                        borderRadius: 16,
                        padding: 16,
                        borderWidth: 1,
                        borderColor: "#e5e7eb",
                      }}
                    >
                      <ActivityIndicator size="small" color="#8b5cf6" />
                    </View>
                  </View>
                )}
              </>
            )}
          </ScrollView>

          {/* Input */}
          <View
            style={{
              paddingHorizontal: 20,
              paddingTop: 16,
              paddingBottom: insets.bottom + 16,
              backgroundColor: "#ffffff",
              borderTopWidth: 1,
              borderTopColor: "#e5e7eb",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
              }}
            >
              <TextInput
                value={input}
                onChangeText={setInput}
                placeholder="Ask about your portfolio..."
                placeholderTextColor="#9ca3af"
                style={{
                  flex: 1,
                  backgroundColor: "#f9fafb",
                  borderRadius: 12,
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  fontSize: 14,
                  color: "#111827",
                  borderWidth: 1,
                  borderColor: "#e5e7eb",
                }}
                multiline
                maxLength={500}
                editable={!isLoading}
              />
              <TouchableOpacity
                onPress={sendMessage}
                disabled={!input.trim() || isLoading}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor:
                    !input.trim() || isLoading ? "#d1d5db" : "#8b5cf6",
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Send size={20} color="#ffffff" />
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}
