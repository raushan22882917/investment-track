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

    const { data: assets, error } = await supabase.from("startup_investments").select("*").eq("user_id", user.id);
    if (error) throw error;

    const now = new Date();
    const calculations = (assets || []).map((a: any) => {
      const invested = Number(a.invested_amount) || 0;
      const equityPct = Number(a.equity_percent) || 0;
      const currentValuation = Number(a.current_valuation) || 0;
      const currentStakeValue = currentValuation * (equityPct / 100);
      const unrealizedGainLoss = currentStakeValue - invested;
      const moic = invested > 0 ? currentStakeValue / invested : 0;

      const investmentDate = a.investment_date ? new Date(a.investment_date) : now;
      const yearsHeld = Math.max((now.getTime() - investmentDate.getTime()) / (365.25 * 24 * 3600 * 1000), 0.01);
      const irr = invested > 0 && currentStakeValue > 0 ? (Math.pow(currentStakeValue / invested, 1 / yearsHeld) - 1) * 100 : 0;

      const expectedExitYear = a.expected_exit_year || (now.getFullYear() + 5);
      const yearsToExit = expectedExitYear - now.getFullYear();

      const reminders: any[] = [];
      if (yearsToExit <= 2 && yearsToExit > 0) {
        reminders.push({ type: "exit_planning", date: `${expectedExitYear}-01-01`, message: `Plan exit strategy for ${a.startup_name} (${yearsToExit} years)` });
      }
      reminders.push({ type: "valuation_update", date: new Date(now.getFullYear(), now.getMonth() + 6, 1).toISOString(), message: `Update valuation for ${a.startup_name}` });

      return {
        id: a.id,
        startup_name: a.startup_name,
        investment_round: a.investment_round,
        invested,
        equityPercent: equityPct,
        currentValuation,
        currentStakeValue: Math.round(currentStakeValue),
        unrealizedGainLoss: Math.round(unrealizedGainLoss),
        moic: Math.round(moic * 100) / 100,
        irr: Math.round(irr * 100) / 100,
        yearsHeld: Math.round(yearsHeld * 10) / 10,
        expectedExitYear,
        yearsToExit,
        reminders,
        aiInsights: {
          illiquidityWarning: "high",
          highRiskExposure: invested > 100000 ? "very_high" : invested > 50000 ? "high" : "medium",
          moicRating: moic >= 3 ? "excellent" : moic >= 1.5 ? "good" : moic >= 1 ? "break_even" : "loss",
        },
      };
    });

    const summary = {
      totalAssets: calculations.length,
      totalInvested: calculations.reduce((s: number, c: any) => s + c.invested, 0),
      totalStakeValue: calculations.reduce((s: number, c: any) => s + c.currentStakeValue, 0),
      avgMoic: calculations.length > 0 ? calculations.reduce((s: number, c: any) => s + c.moic, 0) / calculations.length : 0,
      allReminders: calculations.flatMap((c: any) => c.reminders),
    };

    return new Response(JSON.stringify({ calculations, summary }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
