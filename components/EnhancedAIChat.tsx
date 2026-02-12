import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from "react-native";
import { supabase } from "@/lib/supabase";
import {
  Send,
  Bot,
  User,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Shield,
  PieChart,
  Info,
  AlertTriangle,
  ChevronDown,
  Sparkles,
  Brain,
  BarChart3,
} from "lucide-react-native";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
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

interface AIResponse {
  message: string;
  suggestions: string[];
  data?: any;
}

export const EnhancedAIChat: React.FC<{ onClose?: () => void }> = ({ onClose }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [portfolioContext, setPortfolioContext] = useState<PortfolioContext | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const scrollViewRef = useRef<ScrollView>(null);
  const inputRef = useRef<TextInput>(null);

  const quickSuggestions = [
    "How is my portfolio performing?",
    "What are my biggest risks?",
    "Should I rebalance my portfolio?",
    "Which assets are underperforming?",
    "What's my diversification score?",
    "Explain my risk analysis",
  ];

  const contextualSuggestions = [
    "Analyze my portfolio risk",
    "Recommend diversification improvements",
    "Explain my recent performance",
    "Suggest portfolio optimization",
    "Alert me about concentration risks",
    "Compare my portfolio to benchmarks",
  ];

  useEffect(() => {
    fetchPortfolioContext();
    // Add welcome message
    setMessages([{
      id: "1",
      role: "assistant",
      content: "👋 Hi! I'm your AI investment assistant. I can analyze your portfolio, provide personalized recommendations, and help you make better investment decisions. Ask me anything about your investments!",
      timestamp: new Date().toISOString(),
    }]);
  }, []);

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

  const generateAIResponse = async (userMessage: string): Promise<AIResponse> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Prepare context for AI
      const context = {
        userMessage,
        portfolio: portfolioContext,
        timestamp: new Date().toISOString(),
      };

      const { data, error } = await supabase.functions.invoke('ai-copilot', {
        body: {
          message: userMessage,
          context: context,
          userId: user.id,
        }
      });

      if (error) throw error;

      return {
        message: data.response || "I apologize, but I couldn't process your request. Please try again.",
        suggestions: data.suggestions || [],
        data: data.data,
      };
    } catch (error) {
      console.error("AI response error:", error);
      
      // Fallback to context-based responses
      return generateFallbackResponse(userMessage);
    }
  };

  const generateFallbackResponse = (userMessage: string): AIResponse => {
    const message = userMessage.toLowerCase();
    
    if (!portfolioContext) {
      return {
        message: "I don't have access to your portfolio data right now. Please make sure you have investments added to your portfolio.",
        suggestions: ["Add investments to portfolio", "Refresh portfolio data", "Check portfolio settings"],
      };
    }

    // Context-aware fallback responses
    if (message.includes("risk") || message.includes("dangerous")) {
      const riskLevel = portfolioContext.riskScore >= 7 ? "high" : portfolioContext.riskScore >= 4 ? "medium" : "low";
      return {
        message: `Your portfolio has a ${riskLevel} risk score of ${portfolioContext.riskScore}/10. ${
          portfolioContext.riskScore >= 7 
            ? "Consider reducing exposure to volatile assets and increasing diversification."
            : portfolioContext.riskScore >= 4
            ? "Your risk level is moderate. Consider balancing growth and stability."
            : "Your portfolio appears to be conservatively positioned."
        }`,
        suggestions: portfolioContext.riskScore >= 7 ? [
          "Reduce high-risk asset allocation",
          "Add defensive assets like bonds",
          "Improve diversification"
        ] : ["Maintain current strategy", "Consider growth opportunities"],
      };
    }

    if (message.includes("performance") || message.includes("doing")) {
      const performance = portfolioContext.totalReturnPercent >= 0 ? "positive" : "negative";
      return {
        message: `Your portfolio is showing ${performance} performance with a ${portfolioContext.totalReturnPercent.toFixed(2)}% return (${formatCurrency(portfolioContext.totalReturn)}). ${
          portfolioContext.totalReturnPercent >= 5
            ? "Great job! Your investments are performing well."
            : portfolioContext.totalReturnPercent <= -5
            ? "Your portfolio is down. Consider reviewing your investment strategy."
            : "Your portfolio is relatively stable."
        }`,
        suggestions: portfolioContext.totalReturnPercent < 0 ? [
          "Analyze underperforming assets",
          "Consider rebalancing",
          "Review investment timeline"
        ] : ["Continue current strategy", "Look for growth opportunities"],
      };
    }

    if (message.includes("diversification") || message.includes("balanced")) {
      return {
        message: `Your diversification score is ${portfolioContext.diversificationScore}/100. ${
          portfolioContext.diversificationScore >= 70
            ? "Excellent! Your portfolio is well-diversified."
            : portfolioContext.diversificationScore >= 40
            ? "Your diversification is moderate. Consider adding more variety."
            : "Low diversification detected. Consider spreading across different asset classes."
        }`,
        suggestions: portfolioContext.diversificationScore < 70 ? [
          "Add different asset classes",
          "Consider international exposure",
          "Balance growth and value assets"
        ] : ["Maintain diversification"],
      };
    }

    // Generic fallback
    return {
      message: `Based on your portfolio of ${portfolioContext.assetCount} assets worth ${formatCurrency(portfolioContext.totalWorth)}, I can provide personalized investment advice. Your portfolio has a ${portfolioContext.totalReturnPercent >= 0 ? "positive" : "negative"} return of ${portfolioContext.totalReturnPercent.toFixed(2)}%.`,
      suggestions: contextualSuggestions,
    };
  };

  const handleSendMessage = async () => {
    if (!inputText.trim() || loading) return;

    const userMessage = inputText.trim();
    setInputText("");
    setShowSuggestions(false);

    // Add user message
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: "user",
      content: userMessage,
      timestamp: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    try {
      const aiResponse = await generateAIResponse(userMessage);
      
      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: aiResponse.message,
        timestamp: new Date().toISOString(),
        data: aiResponse.data,
      };

      setMessages(prev => [...prev, assistantMsg]);
    } catch (error) {
      console.error("Error sending message:", error);
      
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: "Sorry, I encountered an error. Please try again.",
        timestamp: new Date().toISOString(),
      };
      
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleSuggestionPress = (suggestion: string) => {
    setInputText(suggestion);
    inputRef.current?.focus();
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const renderMessage = (message: ChatMessage) => {
    const isUser = message.role === "user";
    
    return (
      <View style={[
        styles.messageContainer,
        isUser ? styles.userMessage : styles.assistantMessage
      ]}>
        <View style={[
          styles.messageBubble,
          isUser ? styles.userBubble : styles.assistantBubble
        ]}>
          {!isUser && (
            <View style={styles.assistantHeader}>
              <Bot size={16} color="#10b981" />
              <Text style={styles.assistantName}>AI Assistant</Text>
            </View>
          )}
          
          <Text style={[
            styles.messageText,
            isUser ? styles.userText : styles.assistantText
          ]}>
            {message.content}
          </Text>
          
          <Text style={[
            styles.messageTime,
            isUser ? styles.userTime : styles.assistantTime
          ]}>
            {new Date(message.timestamp).toLocaleTimeString([], { 
              hour: '2-digit', 
              minute: '2-digit' 
            })}
          </Text>
        </View>
      </View>
    );
  };

  const renderPortfolioContext = () => {
    if (!portfolioContext) return null;

    return (
      <View style={styles.contextCard}>
        <View style={styles.contextHeader}>
          <Brain size={16} color="#10b981" />
          <Text style={styles.contextTitle}>Portfolio Context</Text>
          <Sparkles size={14} color="#f59e0b" />
        </View>
        
        <View style={styles.contextGrid}>
          <View style={styles.contextItem}>
            <DollarSign size={14} color="#6b7280" />
            <Text style={styles.contextLabel}>Total Worth</Text>
            <Text style={styles.contextValue}>{formatCurrency(portfolioContext.totalWorth)}</Text>
          </View>
          
          <View style={styles.contextItem}>
            <TrendingUp size={14} color="#6b7280" />
            <Text style={styles.contextLabel}>Return</Text>
            <Text style={[
              styles.contextValue,
              { color: portfolioContext.totalReturnPercent >= 0 ? "#10b981" : "#ef4444" }
            ]}>
              {portfolioContext.totalReturnPercent >= 0 ? "+" : ""}{portfolioContext.totalReturnPercent.toFixed(1)}%
            </Text>
          </View>
          
          <View style={styles.contextItem}>
            <Shield size={14} color="#6b7280" />
            <Text style={styles.contextLabel}>Risk Score</Text>
            <Text style={[
              styles.contextValue,
              { color: portfolioContext.riskScore >= 7 ? "#ef4444" : portfolioContext.riskScore >= 4 ? "#f59e0b" : "#10b981" }
            ]}>
              {portfolioContext.riskScore}/10
            </Text>
          </View>
          
          <View style={styles.contextItem}>
            <PieChart size={14} color="#6b7280" />
            <Text style={styles.contextLabel}>Diversity</Text>
            <Text style={[
              styles.contextValue,
              { color: portfolioContext.diversificationScore >= 70 ? "#10b981" : portfolioContext.diversificationScore >= 40 ? "#f59e0b" : "#ef4444" }
            ]}>
              {portfolioContext.diversificationScore}/100
            </Text>
          </View>
        </View>
        
        {portfolioContext.recentAlerts.length > 0 && (
          <View style={styles.alertsContext}>
            <Text style={styles.alertsTitle}>Recent Alerts</Text>
            {portfolioContext.recentAlerts.slice(0, 2).map((alert, index) => (
              <View key={index} style={styles.alertItem}>
                <AlertTriangle size={12} color="#f59e0b" />
                <Text style={styles.alertText} numberOfLines={1}>{alert.title}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Bot size={20} color="#10b981" />
          <Text style={styles.headerTitle}>AI Investment Assistant</Text>
        </View>
        {onClose && (
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeButtonText}>×</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Portfolio Context */}
      {renderPortfolioContext()}

      {/* Messages */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.messagesContainer}
        showsVerticalScrollIndicator={false}
      >
        {messages.map(renderMessage)}
        
        {loading && (
          <View style={[styles.messageContainer, styles.assistantMessage]}>
            <View style={[styles.messageBubble, styles.assistantBubble]}>
              <View style={styles.assistantHeader}>
                <Bot size={16} color="#10b981" />
                <Text style={styles.assistantName}>AI Assistant</Text>
              </View>
              <ActivityIndicator size="small" color="#10b981" />
              <Text style={styles.typingText}>Thinking...</Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Suggestions */}
      {showSuggestions && !loading && (
        <View style={styles.suggestionsContainer}>
          <Text style={styles.suggestionsTitle}>Quick Questions</Text>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            style={styles.suggestionsScroll}
          >
            {quickSuggestions.map((suggestion, index) => (
              <TouchableOpacity
                key={index}
                style={styles.suggestionChip}
                onPress={() => handleSuggestionPress(suggestion)}
              >
                <Text style={styles.suggestionText}>{suggestion}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Input */}
      <View style={styles.inputContainer}>
        <TextInput
          ref={inputRef}
          style={styles.textInput}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Ask about your portfolio..."
          placeholderTextColor="#9ca3af"
          multiline
          maxLength={500}
          onSubmitEditing={handleSendMessage}
        />
        
        <TouchableOpacity
          style={[styles.sendButton, (!inputText.trim() || loading) && styles.sendButtonDisabled]}
          onPress={handleSendMessage}
          disabled={!inputText.trim() || loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Send size={16} color="#ffffff" />
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9fafb",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  },
  closeButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#f3f4f6",
    justifyContent: "center",
    alignItems: "center",
  },
  closeButtonText: {
    fontSize: 16,
    color: "#6b7280",
    lineHeight: 20,
  },
  contextCard: {
    margin: 16,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    padding: 16,
  },
  contextHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  contextTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
    flex: 1,
  },
  contextGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  contextItem: {
    flexDirection: "column",
    alignItems: "center",
    minWidth: 80,
  },
  contextLabel: {
    fontSize: 10,
    color: "#6b7280",
    marginTop: 2,
  },
  contextValue: {
    fontSize: 12,
    fontWeight: "600",
    color: "#111827",
  },
  alertsContext: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
  },
  alertsTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 8,
  },
  alertItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  alertText: {
    fontSize: 11,
    color: "#6b7280",
    flex: 1,
  },
  messagesContainer: {
    flex: 1,
    paddingHorizontal: 16,
  },
  messageContainer: {
    marginVertical: 4,
  },
  userMessage: {
    alignItems: "flex-end",
  },
  assistantMessage: {
    alignItems: "flex-start",
  },
  messageBubble: {
    maxWidth: "80%",
    padding: 12,
    borderRadius: 16,
  },
  userBubble: {
    backgroundColor: "#10b981",
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderBottomLeftRadius: 4,
  },
  assistantHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  assistantName: {
    fontSize: 12,
    fontWeight: "600",
    color: "#10b981",
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  userText: {
    color: "#ffffff",
  },
  assistantText: {
    color: "#111827",
  },
  messageTime: {
    fontSize: 10,
    marginTop: 4,
  },
  userTime: {
    color: "#d1fae5",
    textAlign: "right",
  },
  assistantTime: {
    color: "#9ca3af",
  },
  typingText: {
    fontSize: 12,
    color: "#9ca3af",
    fontStyle: "italic",
    marginTop: 4,
  },
  suggestionsContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  suggestionsTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6b7280",
    marginBottom: 8,
  },
  suggestionsScroll: {
    flexDirection: "row",
  },
  suggestionChip: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
  },
  suggestionText: {
    fontSize: 12,
    color: "#374151",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#ffffff",
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    gap: 8,
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    fontSize: 14,
    backgroundColor: "#f9fafb",
    maxHeight: 80,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#10b981",
    justifyContent: "center",
    alignItems: "center",
  },
  sendButtonDisabled: {
    backgroundColor: "#d1d5db",
  },
});
