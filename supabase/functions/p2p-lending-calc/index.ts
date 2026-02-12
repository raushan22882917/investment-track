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

    const { data: assets, error } = await supabase.from("p2p_lending_assets").select("*").eq("user_id", user.id);
    if (error) throw error;

    const now = new Date();
    const calculations = (assets || []).map((a: any) => {
      const principal = Number(a.principal) || 0;
      const rate = Number(a.interest_rate) || 0;
      const tenure = Number(a.loan_tenure_months) || 12;
      const emi = Number(a.emi_amount) || 0;
      const defaultProb = Number(a.default_probability) || 0;

      const totalInterest = (emi * tenure) - principal;
      const monthlyCashFlow = emi;
      const grossReturn = principal > 0 ? (totalInterest / principal) * 100 : 0;
      const expectedReturnAfterDefault = grossReturn * (1 - defaultProb / 100);

      const startDate = a.start_date ? new Date(a.start_date) : now;
      const monthsElapsed = Math.max((now.getTime() - startDate.getTime()) / (30.44 * 24 * 3600 * 1000), 0);
      const monthsRemaining = Math.max(tenure - monthsElapsed, 0);
      const endDate = new Date(startDate.getTime() + tenure * 30.44 * 24 * 3600 * 1000);

      const reminders: any[] = [];
      reminders.push({ type: "emi_receipt", date: new Date(now.getFullYear(), now.getMonth() + 1, 5).toISOString(), message: `EMI receipt expected from ${a.platform_name}` });
      if (defaultProb > 20) {
        reminders.push({ type: "high_default_risk", date: now.toISOString(), message: `High default risk (${defaultProb}%) for loan on ${a.platform_name}` });
      }

      return {
        id: a.id,
        platform_name: a.platform_name,
        borrower_id: a.borrower_id,
        principal,
        interestRate: rate,
        tenureMonths: tenure,
        emiAmount: emi,
        totalInterest: Math.round(totalInterest),
        monthlyCashFlow,
        grossReturnPct: Math.round(grossReturn * 100) / 100,
        expectedReturnAfterDefault: Math.round(expectedReturnAfterDefault * 100) / 100,
        defaultProbability: defaultProb,
        monthsElapsed: Math.round(monthsElapsed),
        monthsRemaining: Math.round(monthsRemaining),
        endDate: endDate.toISOString(),
        reminders,
        aiInsights: {
          creditRisk: defaultProb > 15 ? "high" : defaultProb > 5 ? "medium" : "low",
          cashFlowDependency: emi > 0 ? "active" : "none",
        },
      };
    });

    const summary = {
      totalAssets: calculations.length,
      totalPrincipal: calculations.reduce((s: number, c: any) => s + c.principal, 0),
      totalExpectedInterest: calculations.reduce((s: number, c: any) => s + c.totalInterest, 0),
      totalMonthlyCashFlow: calculations.reduce((s: number, c: any) => s + c.monthlyCashFlow, 0),
      avgDefaultProbability: calculations.length > 0 ? calculations.reduce((s: number, c: any) => s + c.defaultProbability, 0) / calculations.length : 0,
      allReminders: calculations.flatMap((c: any) => c.reminders),
    };

    return new Response(JSON.stringify({ calculations, summary }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
