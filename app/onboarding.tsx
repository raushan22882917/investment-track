import { useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  Linking,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

const { width } = Dimensions.get("window");

const ASSET_TYPES = [
  { id: 1, name: "Stocks", icon: "📈", color: "#667eea" },
  { id: 2, name: "Mutual Funds", icon: "📊", color: "#f093fb" },
  { id: 3, name: "Gold / Silver", icon: "🪙", color: "#ffd89b" },
  { id: 4, name: "Crypto", icon: "₿", color: "#4facfe" },
  { id: 5, name: "Fixed Income", icon: "🏦", color: "#43e97b" },
  { id: 6, name: "Real Estate", icon: "🏠", color: "#fa709a" },
  { id: 7, name: "Private / Manual", icon: "📄", color: "#30cfd0" },
];

const GOALS = [
  { id: "growth", label: "Growth", icon: "🚀", description: "Maximize returns over time", color: "#667eea" },
  { id: "income", label: "Income", icon: "💰", description: "Generate regular income", color: "#f093fb" },
  { id: "safety", label: "Safety", icon: "🛡️", description: "Preserve capital", color: "#43e97b" },
];

const CURRENCIES = ["USD", "EUR", "GBP", "INR", "JPY", "AUD", "CAD", "CHF"];

const COUNTRIES = [
  "United States",
  "United Kingdom",
  "India",
  "Canada",
  "Australia",
  "Germany",
  "France",
  "Japan",
];

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selectedAssetTypes, setSelectedAssetTypes] = useState<number[]>([]);
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [country, setCountry] = useState("United States");
  const [currency, setCurrency] = useState("USD");
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const toggleAssetType = (id: number) => {
    setSelectedAssetTypes((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const toggleGoal = (id: string) => {
    setSelectedGoals((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]
    );
  };

  const handleComplete = useCallback(async () => {
    setLoading(true);
    try {
      await AsyncStorage.setItem("hasSeenOnboarding", "true");
      await AsyncStorage.setItem(
        "onboardingData",
        JSON.stringify({
          assetTypes: selectedAssetTypes,
          goals: selectedGoals,
          country,
          currency,
        })
      );

      if (user?.id) {
        const { error } = await supabase.auth.updateUser({
          data: {
            onboarding_completed: true,
            country,
            currency,
            asset_types: selectedAssetTypes,
            goals: selectedGoals,
          },
        });

        if (error) {
          console.error("Error saving onboarding to Supabase:", error);
        }
      }
      
      if (user) {
        router.replace("/(tabs)");
      } else {
        router.replace("/(auth)/login");
      }
    } catch (error) {
      console.error("Error completing onboarding:", error);
      setLoading(false);
    }
  }, [selectedAssetTypes, selectedGoals, country, currency, user, router]);

  const canProceed = () => {
    if (step === 0) return acceptedTerms;
    if (step === 1) return selectedAssetTypes.length > 0;
    if (step === 2) return country && currency;
    if (step === 3) return selectedGoals.length > 0;
    return false;
  };

  const openTerms = () => {
    Linking.openURL("https://yourapp.com/terms");
  };

  const openPrivacy = () => {
    Linking.openURL("https://yourapp.com/privacy");
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#0f172a" }}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      {/* Progress Bar */}
      <View
        style={{
          paddingTop: insets.top + 10,
          paddingHorizontal: 20,
          paddingBottom: 20,
        }}
      >
        <View
          style={{
            height: 4,
            backgroundColor: "#1e293b",
            borderRadius: 2,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: "100%",
              width: `${(step / 3) * 100}%`,
              backgroundColor: "#10b981",
            }}
          />
        </View>
        <Text
          style={{
            fontSize: 12,
            color: "#94a3b8",
            marginTop: 8,
            textAlign: "center",
          }}
        >
          Step {step} of 4
        </Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: 20,
          paddingBottom: insets.bottom + 120,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Welcome Screen */}
        {step === 0 && (
          <View style={{ alignItems: "center", paddingTop: 40 }}>
            <Text style={{ fontSize: 48, marginBottom: 20 }}>💼</Text>
            <Text
              style={{
                fontSize: 32,
                fontWeight: "bold",
                color: "#ffffff",
                textAlign: "center",
                marginBottom: 12,
              }}
            >
              Welcome to{"\n"}Investment Tracker
            </Text>
            <Text
              style={{
                fontSize: 16,
                color: "#94a3b8",
                textAlign: "center",
                marginBottom: 40,
                lineHeight: 24,
              }}
            >
              Track all your investments in one place.{"\n"}
              Stocks, crypto, real estate, and more.
            </Text>

            {/* Features */}
            <View style={{ width: "100%", gap: 16, marginBottom: 40 }}>
              {[
                { icon: "📊", title: "Multi-Asset Tracking", desc: "Stocks, crypto, gold, real estate & more" },
                { icon: "📈", title: "Real-Time Updates", desc: "Live market data and portfolio insights" },
                { icon: "🔔", title: "Smart Alerts", desc: "Get notified on price changes" },
                { icon: "🔒", title: "Secure & Private", desc: "Your data is encrypted and safe" },
              ].map((feature, index) => (
                <View
                  key={index}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: "#1e293b",
                    padding: 16,
                    borderRadius: 12,
                  }}
                >
                  <Text style={{ fontSize: 32, marginRight: 16 }}>
                    {feature.icon}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 16,
                        fontWeight: "600",
                        color: "#ffffff",
                        marginBottom: 4,
                      }}
                    >
                      {feature.title}
                    </Text>
                    <Text style={{ fontSize: 14, color: "#94a3b8" }}>
                      {feature.desc}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            {/* Terms and Conditions */}
            <View
              style={{
                width: "100%",
                backgroundColor: "#1e293b",
                padding: 20,
                borderRadius: 12,
                marginBottom: 20,
              }}
            >
              <TouchableOpacity
                onPress={() => setAcceptedTerms(!acceptedTerms)}
                style={{
                  flexDirection: "row",
                  alignItems: "flex-start",
                }}
              >
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 6,
                    borderWidth: 2,
                    borderColor: acceptedTerms ? "#10b981" : "#475569",
                    backgroundColor: acceptedTerms ? "#10b981" : "transparent",
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 12,
                  }}
                >
                  {acceptedTerms && (
                    <Text style={{ color: "#ffffff", fontSize: 16 }}>✓</Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, color: "#cbd5e1", lineHeight: 20 }}>
                    I agree to the{" "}
                    <Text
                      onPress={openTerms}
                      style={{ color: "#10b981", textDecorationLine: "underline" }}
                    >
                      Terms of Service
                    </Text>
                    {" "}and{" "}
                    <Text
                      onPress={openPrivacy}
                      style={{ color: "#10b981", textDecorationLine: "underline" }}
                    >
                      Privacy Policy
                    </Text>
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Asset Types Selection */}
        {step === 1 && (
          <View>
            <Text
              style={{
                fontSize: 28,
                fontWeight: "bold",
                color: "#ffffff",
                marginBottom: 8,
              }}
            >
              What do you invest in?
            </Text>
            <Text
              style={{
                fontSize: 16,
                color: "#94a3b8",
                marginBottom: 24,
              }}
            >
              Select all asset types you want to track
            </Text>

            <View style={{ gap: 12 }}>
              {ASSET_TYPES.map((asset) => {
                const isSelected = selectedAssetTypes.includes(asset.id);
                return (
                  <TouchableOpacity
                    key={asset.id}
                    onPress={() => toggleAssetType(asset.id)}
                    activeOpacity={0.7}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      padding: 18,
                      borderRadius: 16,
                      backgroundColor: isSelected ? asset.color : "#1e293b",
                      borderWidth: 2,
                      borderColor: isSelected ? asset.color : "#334155",
                    }}
                  >
                    <Text style={{ fontSize: 32 }}>{asset.icon}</Text>
                    <Text
                      style={{
                        flex: 1,
                        marginLeft: 16,
                        fontSize: 18,
                        fontWeight: "600",
                        color: "#ffffff",
                      }}
                    >
                      {asset.name}
                    </Text>
                    {isSelected && (
                      <View
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 14,
                          backgroundColor: "rgba(255,255,255,0.3)",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Text style={{ fontSize: 18, color: "#ffffff" }}>✓</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Location & Currency */}
        {step === 2 && (
          <View>
            <Text
              style={{
                fontSize: 28,
                fontWeight: "bold",
                color: "#ffffff",
                marginBottom: 8,
              }}
            >
              Location & Currency
            </Text>
            <Text
              style={{
                fontSize: 16,
                color: "#94a3b8",
                marginBottom: 24,
              }}
            >
              Help us personalize your experience
            </Text>

            <View style={{ gap: 24 }}>
              <View>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: "600",
                    color: "#ffffff",
                    marginBottom: 12,
                  }}
                >
                  🌍 Country
                </Text>
                <View style={{ gap: 10 }}>
                  {COUNTRIES.map((c) => (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setCountry(c)}
                      style={{
                        padding: 16,
                        borderRadius: 12,
                        backgroundColor: country === c ? "#10b981" : "#1e293b",
                        borderWidth: 2,
                        borderColor: country === c ? "#10b981" : "#334155",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 16,
                          fontWeight: "600",
                          color: "#ffffff",
                        }}
                      >
                        {c}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: "600",
                    color: "#ffffff",
                    marginBottom: 12,
                  }}
                >
                  💱 Currency
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                  {CURRENCIES.map((c) => (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setCurrency(c)}
                      style={{
                        paddingHorizontal: 24,
                        paddingVertical: 14,
                        borderRadius: 10,
                        backgroundColor: currency === c ? "#10b981" : "#1e293b",
                        borderWidth: 2,
                        borderColor: currency === c ? "#10b981" : "#334155",
                        minWidth: 80,
                        alignItems: "center",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 16,
                          fontWeight: "600",
                          color: "#ffffff",
                        }}
                      >
                        {c}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Investment Goals */}
        {step === 3 && (
          <View>
            <Text
              style={{
                fontSize: 28,
                fontWeight: "bold",
                color: "#ffffff",
                marginBottom: 8,
              }}
            >
              Investment Goals
            </Text>
            <Text
              style={{
                fontSize: 16,
                color: "#94a3b8",
                marginBottom: 24,
              }}
            >
              What are you trying to achieve?
            </Text>

            <View style={{ gap: 16 }}>
              {GOALS.map((goal) => {
                const isSelected = selectedGoals.includes(goal.id);
                return (
                  <TouchableOpacity
                    key={goal.id}
                    onPress={() => toggleGoal(goal.id)}
                    activeOpacity={0.7}
                    style={{
                      padding: 20,
                      borderRadius: 16,
                      backgroundColor: isSelected ? goal.color : "#1e293b",
                      borderWidth: 2,
                      borderColor: isSelected ? goal.color : "#334155",
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        marginBottom: 8,
                      }}
                    >
                      <Text style={{ fontSize: 32, marginRight: 12 }}>
                        {goal.icon}
                      </Text>
                      <Text
                        style={{
                          flex: 1,
                          fontSize: 22,
                          fontWeight: "700",
                          color: "#ffffff",
                        }}
                      >
                        {goal.label}
                      </Text>
                      {isSelected && (
                        <View
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 14,
                            backgroundColor: "rgba(255,255,255,0.3)",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Text style={{ fontSize: 18, color: "#ffffff" }}>✓</Text>
                        </View>
                      )}
                    </View>
                    <Text
                      style={{
                        fontSize: 15,
                        color: isSelected ? "#ffffff" : "#94a3b8",
                        opacity: isSelected ? 0.9 : 1,
                      }}
                    >
                      {goal.description}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Footer Buttons */}
      <View
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          padding: 20,
          paddingBottom: insets.bottom + 20,
          backgroundColor: "#0f172a",
          borderTopWidth: 1,
          borderTopColor: "#1e293b",
        }}
      >
        <View style={{ flexDirection: "row", gap: 12 }}>
          {step > 0 && (
            <TouchableOpacity
              onPress={() => setStep(step - 1)}
              style={{
                flex: 1,
                padding: 18,
                borderRadius: 12,
                backgroundColor: "#1e293b",
                alignItems: "center",
                borderWidth: 2,
                borderColor: "#334155",
              }}
            >
              <Text
                style={{ fontSize: 16, fontWeight: "600", color: "#ffffff" }}
              >
                Back
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={() => {
              if (step < 3) {
                setStep(step + 1);
              } else {
                handleComplete();
              }
            }}
            disabled={!canProceed() || loading}
            style={{
              flex: step > 0 ? 2 : 1,
              padding: 18,
              borderRadius: 12,
              backgroundColor: canProceed() && !loading ? "#10b981" : "#334155",
              alignItems: "center",
            }}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "600",
                  color: "#ffffff",
                }}
              >
                {step === 0 ? "Get Started" : step === 3 ? "Complete Setup" : "Continue"}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
