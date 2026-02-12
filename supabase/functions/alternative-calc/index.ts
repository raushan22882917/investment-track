import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader! } } });
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: assets, error } = await supabase.from("alternative_investments").select("*").eq("user_id", user.id);
    if (error) throw error;

    const now = new Date();
    const calculations = (assets || []).map((a: any) => {
      const purchasePrice = Number(a.purchase_price) || 0;
      const currentValue = Number(a.estimated_current_value) || purchasePrice;
      const appreciation = Number(a.expected_appreciation) || 0;
      const totalReturn = currentValue - purchasePrice;
      const totalReturnPct = purchasePrice > 0 ? (totalReturn / purchasePrice) * 100 : 0;

      const purchaseDate = a.purchase_date ? new Date(a.purchase_date) : now;
      const yearsHeld = Math.max((now.getTime() - purchaseDate.getTime()) / (365.25 * 24 * 3600 * 1000), 0.01);
      const annualizedGrowth = purchasePrice > 0 && currentValue > 0 ? (Math.pow(currentValue / purchasePrice, 1 / yearsHeld) - 1) * 100 : 0;

      const reminders: any[] = [];
      // Review valuation every 6 months
      reminders.push({ type: "valuation_review", date: new Date(now.getFullYear(), now.getMonth() + 6, 1).toISOString(), message: `Review valuation of ${a.asset_name}` });

      return {
        id: a.id,
        asset_name: a.asset_name,
        category: a.category,
        purchasePrice,
        currentValue,
        totalReturn: Math.round(totalReturn),
        totalReturnPct: Math.round(totalReturnPct * 100) / 100,
        annualizedGrowth: Math.round(annualizedGrowth * 100) / 100,
        yearsHeld: Math.round(yearsHeld * 10) / 10,
        reminders,
        aiInsights: {
          nonCorrelatedBenefit: "Provides portfolio diversification against market volatility",
          illiquidity: "high",
          valuationReliability: a.estimated_current_value ? "user_estimated" : "unknown",
        },
      };
    });

    const summary = {
      totalAssets: calculations.length,
      totalInvested: calculations.reduce((s: number, c: any) => s + c.purchasePrice, 0),
      totalCurrentValue: calculations.reduce((s: number, c: any) => s + c.currentValue, 0),
      totalReturn: calculations.reduce((s: number, c: any) => s + c.totalReturn, 0),
      categoryBreakdown: calculations.reduce((acc: any, c: any) => { acc[c.category] = (acc[c.category] || 0) + 1; return acc; }, {}),
      allReminders: calculations.flatMap((c: any) => c.reminders),
    };

    return new Response(JSON.stringify({ calculations, summary }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
