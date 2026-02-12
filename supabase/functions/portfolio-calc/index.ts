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

    const uid = user.id;

    // Fetch all asset types in parallel
    const [
      { data: mainAssets },
      { data: realEstate },
      { data: mutualFunds },
      { data: fixedIncome },
      { data: p2pLending },
      { data: startups },
      { data: alternatives },
      { data: insurance },
    ] = await Promise.all([
      supabase.from("assets").select("*").eq("user_id", uid),
      supabase.from("real_estate_assets").select("*").eq("user_id", uid),
      supabase.from("mutual_fund_assets").select("*").eq("user_id", uid),
      supabase.from("fixed_income_details").select("*").eq("user_id", uid),
      supabase.from("p2p_lending_assets").select("*").eq("user_id", uid),
      supabase.from("startup_investments").select("*").eq("user_id", uid),
      supabase.from("alternative_investments").select("*").eq("user_id", uid),
      supabase.from("insurance_assets").select("*").eq("user_id", uid),
    ]);

    // Calculate values per category
    const calcCategory = (items: any[], getInvested: (i: any) => number, getValue: (i: any) => number) => {
      const invested = (items || []).reduce((s, i) => s + getInvested(i), 0);
      const value = (items || []).reduce((s, i) => s + getValue(i), 0);
      return { count: (items || []).length, invested, value };
    };

    const categories: Record<string, any> = {
      stocks_crypto: calcCategory(
        (mainAssets || []).filter((a: any) => ["stocks", "crypto", "Stocks", "Crypto"].includes(a.type)),
        (a) => Number(a.invested_amount) || 0,
        (a) => Number(a.current_value) || Number(a.invested_amount) || 0
      ),
      gold: calcCategory(
        (mainAssets || []).filter((a: any) => ["gold", "Gold"].includes(a.type)),
        (a) => Number(a.invested_amount) || 0,
        (a) => Number(a.current_value) || Number(a.invested_amount) || 0
      ),
      real_estate: calcCategory(
        realEstate || [],
        (a) => (Number(a.purchase_price) || 0) * ((Number(a.ownership_percent) || 100) / 100),
        (a) => Number(a.current_estimated_value) || (Number(a.purchase_price) || 0) * ((Number(a.ownership_percent) || 100) / 100)
      ),
      mutual_funds: calcCategory(
        mutualFunds || [],
        (a) => Number(a.invested_amount) || 0,
        (a) => (Number(a.units_held) || 0) * (Number(a.latest_nav) || 0) || Number(a.invested_amount) || 0
      ),
      fixed_income: calcCategory(
        fixedIncome || [],
        (a) => Number(a.principal_amount) || 0,
        (a) => Number(a.principal_amount) || 0 // accrued would need compound calc
      ),
      p2p_lending: calcCategory(
        p2pLending || [],
        (a) => Number(a.principal) || 0,
        (a) => Number(a.principal) || 0
      ),
      startups: calcCategory(
        startups || [],
        (a) => Number(a.invested_amount) || 0,
        (a) => (Number(a.current_valuation) || 0) * ((Number(a.equity_percent) || 0) / 100) || Number(a.invested_amount) || 0
      ),
      alternatives: calcCategory(
        alternatives || [],
        (a) => Number(a.purchase_price) || 0,
        (a) => Number(a.estimated_current_value) || Number(a.purchase_price) || 0
      ),
      insurance: calcCategory(
        insurance || [],
        (a) => {
          const freq: Record<string, number> = { monthly: 12, quarterly: 4, "half-yearly": 2, yearly: 1 };
          return (Number(a.premium_amount) || 0) * (freq[a.premium_frequency] || 1) * (Number(a.policy_term_years) || 10);
        },
        (a) => {
          const freq: Record<string, number> = { monthly: 12, quarterly: 4, "half-yearly": 2, yearly: 1 };
          const annual = (Number(a.premium_amount) || 0) * (freq[a.premium_frequency] || 1);
          const term = Number(a.policy_term_years) || 10;
          const ret = Number(a.expected_return_percent) || 0;
          return ret > 0 ? annual * ((Math.pow(1 + ret / 100, term) - 1) / (ret / 100)) : annual * term;
        }
      ),
    };

    const totalInvested = Object.values(categories).reduce((s: number, c: any) => s + c.invested, 0);
    const totalValue = Object.values(categories).reduce((s: number, c: any) => s + c.value, 0);
    const totalAssets = Object.values(categories).reduce((s: number, c: any) => s + c.count, 0);

    // Asset allocation %
    const assetAllocation: Record<string, number> = {};
    for (const [key, cat] of Object.entries(categories)) {
      assetAllocation[key] = totalValue > 0 ? Math.round(((cat as any).value / totalValue) * 10000) / 100 : 0;
    }

    // Liquidity score (0-100): liquid assets / total
    const liquidValue = (categories.stocks_crypto?.value || 0) + (categories.mutual_funds?.value || 0) + (categories.gold?.value || 0);
    const liquidityScore = totalValue > 0 ? Math.round((liquidValue / totalValue) * 100) : 0;

    // Risk score (1-10)
    const highRiskValue = (categories.startups?.value || 0) + (categories.p2p_lending?.value || 0) + (categories.alternatives?.value || 0);
    const highRiskPct = totalValue > 0 ? (highRiskValue / totalValue) * 100 : 0;
    const riskScore = Math.min(10, Math.round(highRiskPct / 10 + 2));

    // Country exposure from real estate + main assets
    const countryExposure: Record<string, number> = {};
    for (const a of (mainAssets || [])) {
      const country = (a as any).country || "Unknown";
      countryExposure[country] = (countryExposure[country] || 0) + (Number((a as any).current_value) || Number((a as any).invested_amount) || 0);
    }
    for (const a of (realEstate || [])) {
      const country = (a as any).country || "Unknown";
      countryExposure[country] = (countryExposure[country] || 0) + (Number((a as any).current_estimated_value) || Number((a as any).purchase_price) || 0);
    }

    // Sector exposure from main assets
    const sectorExposure: Record<string, number> = {};
    for (const a of (mainAssets || [])) {
      const sector = (a as any).sector || "Unknown";
      sectorExposure[sector] = (sectorExposure[sector] || 0) + (Number((a as any).current_value) || Number((a as any).invested_amount) || 0);
    }

    const netWorth = totalValue;
    const totalReturn = totalValue - totalInvested;
    const totalReturnPct = totalInvested > 0 ? (totalReturn / totalInvested) * 100 : 0;

    return new Response(JSON.stringify({
      netWorth: Math.round(netWorth),
      totalInvested: Math.round(totalInvested),
      totalValue: Math.round(totalValue),
      totalReturn: Math.round(totalReturn),
      totalReturnPct: Math.round(totalReturnPct * 100) / 100,
      totalAssets,
      assetAllocation,
      liquidityScore,
      riskScore,
      countryExposure,
      sectorExposure,
      categories,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
