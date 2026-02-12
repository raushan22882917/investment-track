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

    const { data: funds, error } = await supabase.from("mutual_fund_assets").select("*").eq("user_id", user.id);
    if (error) throw error;

    const now = new Date();
    const calculations = (funds || []).map((f: any) => {
      const invested = Number(f.invested_amount) || 0;
      const units = Number(f.units_held) || 0;
      const nav = Number(f.latest_nav) || 0;
      const currentValue = units * nav;
      const absoluteReturn = currentValue - invested;
      const absoluteReturnPct = invested > 0 ? (absoluteReturn / invested) * 100 : 0;

      const purchaseDate = f.purchase_date ? new Date(f.purchase_date) : now;
      const yearsHeld = Math.max((now.getTime() - purchaseDate.getTime()) / (365.25 * 24 * 3600 * 1000), 0.01);
      const cagr = invested > 0 && currentValue > 0 ? (Math.pow(currentValue / invested, 1 / yearsHeld) - 1) * 100 : 0;

      const reminders: any[] = [];
      if (f.investment_type === "sip" && f.sip_date) {
        const sipDay = f.sip_date;
        const nextSip = new Date(now.getFullYear(), now.getMonth() + (now.getDate() >= sipDay ? 1 : 0), sipDay);
        reminders.push({ type: "sip_due", date: nextSip.toISOString(), message: `SIP due for ${f.fund_name}` });
      }

      return {
        id: f.id,
        fund_name: f.fund_name,
        fund_category: f.fund_category,
        investment_type: f.investment_type,
        invested,
        units,
        nav,
        currentValue: Math.round(currentValue * 100) / 100,
        absoluteReturn: Math.round(absoluteReturn * 100) / 100,
        absoluteReturnPct: Math.round(absoluteReturnPct * 100) / 100,
        cagr: Math.round(cagr * 100) / 100,
        yearsHeld: Math.round(yearsHeld * 10) / 10,
        reminders,
        aiInsights: {
          riskAlignment: f.fund_category === "equity" ? "high" : f.fund_category === "hybrid" ? "medium" : "low",
          equityExposure: f.fund_category === "equity" ? 100 : f.fund_category === "hybrid" ? 65 : 0,
          debtExposure: f.fund_category === "debt" ? 100 : f.fund_category === "hybrid" ? 35 : 0,
        },
      };
    });

    const summary = {
      totalAssets: calculations.length,
      totalInvested: calculations.reduce((s: number, c: any) => s + c.invested, 0),
      totalCurrentValue: calculations.reduce((s: number, c: any) => s + c.currentValue, 0),
      avgCagr: calculations.length > 0 ? calculations.reduce((s: number, c: any) => s + c.cagr, 0) / calculations.length : 0,
      categoryBreakdown: {
        equity: calculations.filter((c: any) => c.fund_category === "equity").length,
        debt: calculations.filter((c: any) => c.fund_category === "debt").length,
        hybrid: calculations.filter((c: any) => c.fund_category === "hybrid").length,
      },
      allReminders: calculations.flatMap((c: any) => c.reminders),
    };

    return new Response(JSON.stringify({ calculations, summary }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
