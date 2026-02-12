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
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader! } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { data: assets, error } = await supabase.from("real_estate_assets").select("*").eq("user_id", user.id);
    if (error) throw error;

    const now = new Date();
    const calculations = (assets || []).map((a: any) => {
      const purchasePrice = Number(a.purchase_price) || 0;
      const ownershipPct = (Number(a.ownership_percent) || 100) / 100;
      const totalInvested = purchasePrice * ownershipPct;
      const currentValue = Number(a.current_estimated_value) || totalInvested;
      const monthlyRent = Number(a.monthly_rent) || 0;
      const monthlyExpenses = Number(a.monthly_expenses) || 0;
      const loanEmi = Number(a.loan_emi) || 0;
      const appreciation = Number(a.expected_annual_appreciation) || 0;

      const netMonthlyRental = monthlyRent - monthlyExpenses - loanEmi;
      const annualNetRental = netMonthlyRental * 12;
      const annualRentalYield = totalInvested > 0 ? (annualNetRental / totalInvested) * 100 : 0;

      const purchaseDate = a.purchase_date ? new Date(a.purchase_date) : now;
      const yearsHeld = Math.max((now.getTime() - purchaseDate.getTime()) / (365.25 * 24 * 3600 * 1000), 0);
      const appreciatedValue = totalInvested * Math.pow(1 + appreciation / 100, yearsHeld);
      const capitalAppreciation = (currentValue || appreciatedValue) - totalInvested;
      const totalRentalEarned = annualNetRental * yearsHeld;
      const totalReturn = capitalAppreciation + totalRentalEarned;
      const totalReturnPct = totalInvested > 0 ? (totalReturn / totalInvested) * 100 : 0;

      // Reminders
      const reminders: any[] = [];
      if (monthlyRent > 0) {
        const rentDay = a.rent_due_day || 1;
        const nextRent = new Date(now.getFullYear(), now.getMonth() + (now.getDate() >= rentDay ? 1 : 0), rentDay);
        reminders.push({ type: "rent_due", date: nextRent.toISOString(), message: `Rent due for ${a.property_name}` });
      }
      if (a.property_tax_due_date) {
        reminders.push({ type: "property_tax", date: a.property_tax_due_date, message: `Property tax due for ${a.property_name}` });
      }
      if (loanEmi > 0) {
        reminders.push({ type: "loan_emi", date: new Date(now.getFullYear(), now.getMonth() + 1, 5).toISOString(), message: `Loan EMI due for ${a.property_name}` });
      }

      return {
        id: a.id,
        property_name: a.property_name,
        property_type: a.property_type,
        city: a.city,
        country: a.country,
        totalInvested,
        currentValue,
        netMonthlyRental,
        annualNetRental,
        annualRentalYield: Math.round(annualRentalYield * 100) / 100,
        capitalAppreciation: Math.round(capitalAppreciation),
        totalReturn: Math.round(totalReturn),
        totalReturnPct: Math.round(totalReturnPct * 100) / 100,
        yearsHeld: Math.round(yearsHeld * 10) / 10,
        reminders,
        aiInsights: {
          concentrationRisk: totalInvested > 500000 ? "high" : totalInvested > 200000 ? "medium" : "low",
          illiquidityRisk: "high",
          countryExposure: a.country || "Unknown",
          cityExposure: a.city || "Unknown",
        },
      };
    });

    const summary = {
      totalAssets: calculations.length,
      totalInvested: calculations.reduce((s: number, c: any) => s + c.totalInvested, 0),
      totalCurrentValue: calculations.reduce((s: number, c: any) => s + c.currentValue, 0),
      totalAnnualRental: calculations.reduce((s: number, c: any) => s + c.annualNetRental, 0),
      avgRentalYield: calculations.length > 0 ? calculations.reduce((s: number, c: any) => s + c.annualRentalYield, 0) / calculations.length : 0,
      allReminders: calculations.flatMap((c: any) => c.reminders),
    };

    return new Response(JSON.stringify({ calculations, summary }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
