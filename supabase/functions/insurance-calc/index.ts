import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const FREQ_MAP: Record<string, number> = { monthly: 12, quarterly: 4, "half-yearly": 2, yearly: 1 };

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader! } } });
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: assets, error } = await supabase.from("insurance_assets").select("*").eq("user_id", user.id);
    if (error) throw error;

    const now = new Date();
    const calculations = (assets || []).map((a: any) => {
      const premium = Number(a.premium_amount) || 0;
      const freqPerYear = FREQ_MAP[a.premium_frequency] || 1;
      const annualPremium = premium * freqPerYear;
      const term = Number(a.policy_term_years) || 10;
      const sumAssured = Number(a.sum_assured) || 0;
      const expectedReturn = Number(a.expected_return_percent) || 0;

      const totalPremiumsPaid = annualPremium * term;
      // Estimated maturity: compound annual premium at expected return
      const estimatedMaturity = expectedReturn > 0
        ? annualPremium * ((Math.pow(1 + expectedReturn / 100, term) - 1) / (expectedReturn / 100))
        : totalPremiumsPaid;

      const insurancePortion = sumAssured > 0 ? (sumAssured / (sumAssured + estimatedMaturity)) * 100 : 0;
      const investmentPortion = 100 - insurancePortion;

      const costEfficiency = estimatedMaturity > 0 ? (estimatedMaturity / totalPremiumsPaid) * 100 : 0;
      const coverageGap = sumAssured < annualPremium * 10 ? "insufficient" : sumAssured < annualPremium * 20 ? "adequate" : "good";

      const startDate = a.start_date ? new Date(a.start_date) : now;
      const maturityDate = new Date(startDate.getFullYear() + term, startDate.getMonth(), startDate.getDate());

      const reminders: any[] = [];
      // Next premium due
      const nextPremium = new Date(now.getFullYear(), now.getMonth() + (12 / freqPerYear), 1);
      reminders.push({ type: "premium_due", date: nextPremium.toISOString(), message: `Premium due for ${a.policy_name}` });
      reminders.push({ type: "policy_maturity", date: maturityDate.toISOString(), message: `Policy maturity: ${a.policy_name}` });

      return {
        id: a.id,
        policy_name: a.policy_name,
        premiumAmount: premium,
        premiumFrequency: a.premium_frequency,
        annualPremium,
        policyTermYears: term,
        sumAssured,
        expectedReturnPercent: expectedReturn,
        totalPremiumsPaid: Math.round(totalPremiumsPaid),
        estimatedMaturityValue: Math.round(estimatedMaturity),
        insuranceSplitPct: Math.round(insurancePortion * 10) / 10,
        investmentSplitPct: Math.round(investmentPortion * 10) / 10,
        maturityDate: maturityDate.toISOString(),
        reminders,
        aiInsights: {
          costEfficiencyScore: costEfficiency >= 150 ? "good" : costEfficiency >= 100 ? "average" : "poor",
          coverageGap,
        },
      };
    });

    const summary = {
      totalPolicies: calculations.length,
      totalAnnualPremium: calculations.reduce((s: number, c: any) => s + c.annualPremium, 0),
      totalSumAssured: calculations.reduce((s: number, c: any) => s + c.sumAssured, 0),
      totalEstimatedMaturity: calculations.reduce((s: number, c: any) => s + c.estimatedMaturityValue, 0),
      allReminders: calculations.flatMap((c: any) => c.reminders),
    };

    return new Response(JSON.stringify({ calculations, summary }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
