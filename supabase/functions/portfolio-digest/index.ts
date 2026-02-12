import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface PortfolioDigest {
  userId: string;
  totalWorth: number;
  dayChange: number;
  dayChangePercent: number;
  topGainer: { name: string; change: number };
  topLoser: { name: string; change: number };
  riskScore: number;
  diversificationScore: number;
  assetBreakdown: { type: string; value: number; percent: number }[];
  alerts: string[];
  recommendations: string[];
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Get all users who have opted in for digest notifications
    const { data: users, error: usersError } = await supabase
      .from("alert_preferences")
      .select("user_id")
      .eq("alert_type", "portfolio_digest")
      .eq("enabled", true);

    if (usersError) throw usersError;

    if (!users || users.length === 0) {
      return new Response(
        JSON.stringify({ message: "No users opted in for portfolio digest" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const digestsSent: any[] = [];

    // Process each user
    for (const { user_id } of users) {
      try {
        const digest = await generatePortfolioDigest(supabase, user_id);
        
        // Create alert in alert_history
        await supabase.from("alert_history").insert({
          user_id,
          alert_type: "portfolio_digest",
          severity: "low",
          title: "📊 Your Portfolio Digest",
          message: formatDigestMessage(digest),
          data: digest,
          read: false,
          dismissed: false,
        });

        // Create in-app notification
        await supabase.from("alerts").insert({
          user_id,
          alert_type: "custom_reminder",
          title: "📊 Portfolio Digest",
          message: formatShortDigest(digest),
          is_active: true,
          is_recurring: false,
        });

        digestsSent.push({ userId: user_id, success: true });
      } catch (error) {
        console.error(`Error generating digest for user ${user_id}:`, error);
        digestsSent.push({ userId: user_id, success: false, error: error.message });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        digestsSent: digestsSent.length,
        results: digestsSent,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("Portfolio digest error:", e);
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function generatePortfolioDigest(
  supabase: any,
  userId: string
): Promise<PortfolioDigest> {
  // Fetch all user assets
  const { data: assets, error: assetsError } = await supabase
    .from("assets")
    .select("*")
    .eq("user_id", userId);

  if (assetsError) throw assetsError;

  if (!assets || assets.length === 0) {
    throw new Error("No assets found");
  }

  // Calculate total portfolio worth
  let totalWorth = 0;
  let totalCost = 0;
  const assetsByType: { [key: string]: number } = {};

  for (const asset of assets) {
    const currentValue = parseFloat(asset.current_value || 0);
    const purchaseValue = parseFloat(asset.purchase_value || 0);
    
    totalWorth += currentValue;
    totalCost += purchaseValue;

    const type = asset.type || "Other";
    assetsByType[type] = (assetsByType[type] || 0) + currentValue;
  }

  // Calculate day change (simplified - you'd fetch historical data in production)
  const dayChange = totalWorth - totalCost;
  const dayChangePercent = totalCost > 0 ? (dayChange / totalCost) * 100 : 0;

  // Find top gainer and loser
  let topGainer = { name: "N/A", change: 0 };
  let topLoser = { name: "N/A", change: 0 };

  for (const asset of assets) {
    const currentValue = parseFloat(asset.current_value || 0);
    const purchaseValue = parseFloat(asset.purchase_value || 0);
    const change = currentValue - purchaseValue;
    const changePercent = purchaseValue > 0 ? (change / purchaseValue) * 100 : 0;

    if (changePercent > topGainer.change) {
      topGainer = { name: asset.name, change: changePercent };
    }
    if (changePercent < topLoser.change) {
      topLoser = { name: asset.name, change: changePercent };
    }
  }

  // Get risk analysis
  let riskScore = 5;
  let diversificationScore = 50;
  
  try {
    const { data: riskData } = await supabase.functions.invoke("risk-analysis", {
      body: { userId },
    });
    
    if (riskData) {
      riskScore = riskData.overallRiskScore || 5;
      diversificationScore = riskData.diversificationScore || 50;
    }
  } catch (error) {
    console.warn("Risk analysis failed:", error);
  }

  // Calculate asset breakdown
  const assetBreakdown = Object.entries(assetsByType).map(([type, value]) => ({
    type,
    value,
    percent: (value / totalWorth) * 100,
  }));

  // Generate alerts
  const alerts: string[] = [];
  
  if (riskScore >= 7) {
    alerts.push("⚠️ High portfolio risk detected");
  }
  if (diversificationScore < 50) {
    alerts.push("📊 Low diversification - consider adding variety");
  }
  if (dayChangePercent < -5) {
    alerts.push("📉 Significant portfolio decline today");
  }
  if (dayChangePercent > 5) {
    alerts.push("📈 Strong portfolio growth today");
  }

  // Check for concentration risk
  const maxAssetPercent = Math.max(...assetBreakdown.map((a) => a.percent));
  if (maxAssetPercent > 40) {
    alerts.push("🎯 High concentration in single asset class");
  }

  // Generate recommendations
  const recommendations: string[] = [];

  if (diversificationScore < 50) {
    const missingTypes = ["Stocks", "Bonds", "Real Estate", "Gold"].filter(
      (type) => !assetsByType[type]
    );
    if (missingTypes.length > 0) {
      recommendations.push(`Consider adding: ${missingTypes.join(", ")}`);
    }
  }

  if (riskScore >= 7) {
    recommendations.push("Rebalance towards safer assets like bonds or fixed income");
  }

  if (maxAssetPercent > 40) {
    const topAsset = assetBreakdown.reduce((max, asset) =>
      asset.percent > max.percent ? asset : max
    );
    recommendations.push(`Reduce ${topAsset.type} allocation to below 30%`);
  }

  if (totalWorth > 0 && assetsByType["Stocks"] && !assetsByType["Bonds"]) {
    recommendations.push("Add bonds for stability and income generation");
  }

  if (recommendations.length === 0) {
    recommendations.push("Your portfolio looks well-balanced! Keep monitoring regularly.");
  }

  return {
    userId,
    totalWorth,
    dayChange,
    dayChangePercent,
    topGainer,
    topLoser,
    riskScore,
    diversificationScore,
    assetBreakdown,
    alerts,
    recommendations,
  };
}

function formatDigestMessage(digest: PortfolioDigest): string {
  const changeEmoji = digest.dayChangePercent >= 0 ? "📈" : "📉";
  const changeSign = digest.dayChangePercent >= 0 ? "+" : "";
  
  let message = `${changeEmoji} Portfolio Update\n\n`;
  message += `💰 Total Worth: $${digest.totalWorth.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\n`;
  message += `${changeEmoji} Change: ${changeSign}$${digest.dayChange.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${changeSign}${digest.dayChangePercent.toFixed(2)}%)\n\n`;

  if (digest.topGainer.name !== "N/A") {
    message += `🏆 Top Gainer: ${digest.topGainer.name} (+${digest.topGainer.change.toFixed(2)}%)\n`;
  }
  if (digest.topLoser.name !== "N/A") {
    message += `📉 Top Loser: ${digest.topLoser.name} (${digest.topLoser.change.toFixed(2)}%)\n`;
  }

  message += `\n📊 Portfolio Health:\n`;
  message += `• Risk Score: ${digest.riskScore}/10\n`;
  message += `• Diversification: ${digest.diversificationScore}/100\n\n`;

  if (digest.alerts.length > 0) {
    message += `⚠️ Alerts:\n`;
    digest.alerts.forEach((alert) => {
      message += `• ${alert}\n`;
    });
    message += `\n`;
  }

  if (digest.recommendations.length > 0) {
    message += `💡 Recommendations:\n`;
    digest.recommendations.forEach((rec) => {
      message += `• ${rec}\n`;
    });
  }

  return message;
}

function formatShortDigest(digest: PortfolioDigest): string {
  const changeEmoji = digest.dayChangePercent >= 0 ? "📈" : "📉";
  const changeSign = digest.dayChangePercent >= 0 ? "+" : "";
  
  return `${changeEmoji} Portfolio: $${digest.totalWorth.toLocaleString("en-US", { maximumFractionDigits: 0 })} (${changeSign}${digest.dayChangePercent.toFixed(2)}%) | Risk: ${digest.riskScore}/10 | ${digest.alerts.length} alerts`;
}
