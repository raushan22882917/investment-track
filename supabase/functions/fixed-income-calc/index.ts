import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const COMPOUNDING_MAP: Record<string, number> = { monthly: 12, quarterly: 4, "half-yearly": 2, yearly: 1 };

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader! } } });
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: assets, error } = await supabase.from("fixed_income_details").select("*").eq("user_id", user.id);
    if (error) throw error;

    const now = new Date();
    const INFLATION_RATE = 6; // assumed India avg

    const calculations = (assets || []).map((a: any) => {
      const principal = Number(a.principal_amount) || 0;
      const rate = Number(a.interest_rate) || 0;
      const n = COMPOUNDING_MAP[a.compounding_frequency] || 4;
      const startDate = a.start_date ? new Date(a.start_date) : now;
      const maturityDate = a.maturity_date ? new Date(a.maturity_date) : new Date(now.getFullYear() + 5, now.getMonth(), now.getDate());
      const tenureYears = Math.max((maturityDate.getTime() - startDate.getTime()) / (365.25 * 24 * 3600 * 1000), 0.01);
      const elapsedYears = Math.max((now.getTime() - startDate.getTime()) / (365.25 * 24 * 3600 * 1000), 0);

      // Compound interest: A = P(1 + r/n)^(nt)
      const maturityAmount = principal * Math.pow(1 + (rate / 100) / n, n * tenureYears);
      const interestEarned = maturityAmount - principal;
      const currentAccrued = principal * Math.pow(1 + (rate / 100) / n, n * Math.min(elapsedYears, tenureYears));

      // Yearly cash flow for periodic payout
      const yearlyCashFlow = a.payout_type === "periodic" ? principal * (rate / 100) : 0;

      // Inflation-adjusted
      const realReturn = ((1 + rate / 100) / (1 + INFLATION_RATE / 100) - 1) * 100;

      const reminders: any[] = [];
      if (a.maturity_date) {
        const matDate = new Date(a.maturity_date);
        const daysToMaturity = (matDate.getTime() - now.getTime()) / (24 * 3600 * 1000);
        if (daysToMaturity > 0 && daysToMaturity < 90) {
          reminders.push({ type: "maturity", date: a.maturity_date, message: `${a.instrument_name} maturing in ${Math.round(daysToMaturity)} days` });
        }
        reminders.push({ type: "maturity_date", date: a.maturity_date, message: `Maturity: ${a.instrument_name}` });
      }
      if (a.payout_type === "periodic") {
        reminders.push({ type: "interest_payout", date: new Date(now.getFullYear(), now.getMonth() + 3, 1).toISOString(), message: `Interest payout for ${a.instrument_name}` });
      }

      return {
        id: a.id,
        instrument_name: a.instrument_name,
        instrument_type: a.instrument_type,
        principal,
        interestRate: rate,
        compoundingFrequency: a.compounding_frequency,
        tenureYears: Math.round(tenureYears * 10) / 10,
        maturityAmount: Math.round(maturityAmount),
        interestEarned: Math.round(interestEarned),
        currentAccruedValue: Math.round(currentAccrued),
        yearlyCashFlow: Math.round(yearlyCashFlow),
        inflationAdjustedReturn: Math.round(realReturn * 100) / 100,
        payoutType: a.payout_type,
        reminders,
        aiInsights: {
          interestRateRisk: rate < 7 ? "high" : rate < 9 ? "medium" : "low",
          realReturnPositive: realReturn > 0,
        },
      };
    });

    const summary = {
      totalAssets: calculations.length,
      totalPrincipal: calculations.reduce((s: number, c: any) => s + c.principal, 0),
      totalMaturityValue: calculations.reduce((s: number, c: any) => s + c.maturityAmount, 0),
      totalInterestEarned: calculations.reduce((s: number, c: any) => s + c.interestEarned, 0),
      avgRate: calculations.length > 0 ? calculations.reduce((s: number, c: any) => s + c.interestRate, 0) / calculations.length : 0,
      allReminders: calculations.flatMap((c: any) => c.reminders),
    };

    return new Response(JSON.stringify({ calculations, summary }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
