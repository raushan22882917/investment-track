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
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const uid = user.id;
    const now = new Date();
    const alertsCreated: any[] = [];

    // Fetch all user assets
    const { data: assets, error: assetsError } = await supabase
      .from("assets")
      .select("*")
      .eq("user_id", uid);

    if (assetsError) throw assetsError;

    if (!assets || assets.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          alertsCreated: 0,
          message: "No assets found to generate alerts for",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Generate alerts based on asset types
    for (const asset of assets) {
      const assetType = asset.type?.toLowerCase();

      // STOCKS - Dividend and Review Reminders
      if (assetType === "stocks" || assetType === "stock") {
        // Quarterly dividend reminder
        const nextQuarter = new Date(
          now.getFullYear(),
          Math.floor(now.getMonth() / 3) * 3 + 3,
          15
        );

        const dividendAlert = {
          user_id: uid,
          asset_id: asset.id,
          alert_type: "dividend_reminder",
          title: `Dividend Check: ${asset.name}`,
          message: `Check if ${asset.name} ${asset.ticker ? `(${asset.ticker})` : ""} has declared dividends`,
          due_date: nextQuarter.toISOString(),
          reminder_date: new Date(
            nextQuarter.getTime() - 7 * 24 * 60 * 60 * 1000
          ).toISOString(),
          days_before: 7,
          is_active: true,
          is_recurring: true,
          recurrence_pattern: "quarterly",
        };

        // Check if dividend alert already exists for this quarter
        const { data: existingDiv } = await supabase
          .from("alerts")
          .select("id")
          .eq("user_id", uid)
          .eq("asset_id", asset.id)
          .eq("alert_type", "dividend_reminder")
          .gte(
            "due_date",
            new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1).toISOString()
          )
          .maybeSingle();

        if (!existingDiv) {
          const { data, error } = await supabase
            .from("alerts")
            .insert(dividendAlert)
            .select()
            .single();
          if (!error && data) alertsCreated.push(data);
        }

        // Annual review reminder
        const nextYear = new Date(now.getFullYear() + 1, 0, 1);
        const reviewAlert = {
          user_id: uid,
          asset_id: asset.id,
          alert_type: "custom_reminder",
          title: `Review ${asset.name} Performance`,
          message: `Annual review: Evaluate ${asset.name} performance and decide if you should hold, buy more, or sell`,
          due_date: nextYear.toISOString(),
          reminder_date: new Date(
            nextYear.getTime() - 14 * 24 * 60 * 60 * 1000
          ).toISOString(),
          days_before: 14,
          is_active: true,
          is_recurring: true,
          recurrence_pattern: "yearly",
        };

        const { data: existingReview } = await supabase
          .from("alerts")
          .select("id")
          .eq("user_id", uid)
          .eq("asset_id", asset.id)
          .eq("alert_type", "custom_reminder")
          .gte("due_date", new Date(now.getFullYear(), 0, 1).toISOString())
          .ilike("title", `%Review%${asset.name}%`)
          .maybeSingle();

        if (!existingReview) {
          const { data, error } = await supabase
            .from("alerts")
            .insert(reviewAlert)
            .select()
            .single();
          if (!error && data) alertsCreated.push(data);
        }
      }

      // MUTUAL FUNDS - SIP Reminders
      if (assetType === "mutual_funds" || assetType === "mutual fund") {
        const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 5);

        const sipAlert = {
          user_id: uid,
          asset_id: asset.id,
          alert_type: "sip_reminder",
          title: `SIP Due: ${asset.name}`,
          message: `Monthly SIP payment due for ${asset.name}`,
          due_date: nextMonth.toISOString(),
          reminder_date: new Date(
            nextMonth.getTime() - 2 * 24 * 60 * 60 * 1000
          ).toISOString(),
          days_before: 2,
          is_active: true,
          is_recurring: true,
          recurrence_pattern: "monthly",
        };

        const { data: existingSip } = await supabase
          .from("alerts")
          .select("id")
          .eq("user_id", uid)
          .eq("asset_id", asset.id)
          .eq("alert_type", "sip_reminder")
          .gte("due_date", new Date(now.getFullYear(), now.getMonth(), 1).toISOString())
          .maybeSingle();

        if (!existingSip) {
          const { data, error } = await supabase
            .from("alerts")
            .insert(sipAlert)
            .select()
            .single();
          if (!error && data) alertsCreated.push(data);
        }
      }

      // REAL ESTATE - Property Tax and Maintenance Reminders
      if (assetType === "real_estate" || assetType === "real estate") {
        // Annual property tax reminder
        const nextTaxDate = new Date(now.getFullYear(), 3, 1); // April 1st
        if (nextTaxDate < now) {
          nextTaxDate.setFullYear(nextTaxDate.getFullYear() + 1);
        }

        const taxAlert = {
          user_id: uid,
          asset_id: asset.id,
          alert_type: "property_tax_reminder",
          title: `Property Tax Due: ${asset.name}`,
          message: `Annual property tax payment due for ${asset.name}`,
          due_date: nextTaxDate.toISOString(),
          reminder_date: new Date(
            nextTaxDate.getTime() - 30 * 24 * 60 * 60 * 1000
          ).toISOString(),
          days_before: 30,
          is_active: true,
          is_recurring: true,
          recurrence_pattern: "yearly",
        };

        const { data: existingTax } = await supabase
          .from("alerts")
          .select("id")
          .eq("user_id", uid)
          .eq("asset_id", asset.id)
          .eq("alert_type", "property_tax_reminder")
          .gte("due_date", new Date(now.getFullYear(), 0, 1).toISOString())
          .maybeSingle();

        if (!existingTax) {
          const { data, error } = await supabase
            .from("alerts")
            .insert(taxAlert)
            .select()
            .single();
          if (!error && data) alertsCreated.push(data);
        }
      }

      // FIXED INCOME - Maturity Reminders
      if (
        assetType === "fixed_income" ||
        assetType === "fixed income" ||
        assetType === "bonds"
      ) {
        // Check if asset has maturity date in metadata
        const maturityDate = asset.metadata?.maturity_date;
        if (maturityDate) {
          const maturity = new Date(maturityDate);
          if (maturity > now) {
            const maturityAlert = {
              user_id: uid,
              asset_id: asset.id,
              alert_type: "maturity_reminder",
              title: `Maturity Alert: ${asset.name}`,
              message: `${asset.name} will mature on ${maturity.toLocaleDateString()}`,
              due_date: maturity.toISOString(),
              reminder_date: new Date(
                maturity.getTime() - 30 * 24 * 60 * 60 * 1000
              ).toISOString(),
              days_before: 30,
              is_active: true,
              is_recurring: false,
            };

            const { data: existingMaturity } = await supabase
              .from("alerts")
              .select("id")
              .eq("user_id", uid)
              .eq("asset_id", asset.id)
              .eq("alert_type", "maturity_reminder")
              .maybeSingle();

            if (!existingMaturity) {
              const { data, error } = await supabase
                .from("alerts")
                .insert(maturityAlert)
                .select()
                .single();
              if (!error && data) alertsCreated.push(data);
            }
          }
        }
      }

      // CRYPTO - Volatility Check Reminder
      if (assetType === "crypto" || assetType === "cryptocurrency") {
        const nextCheck = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);

        const cryptoAlert = {
          user_id: uid,
          asset_id: asset.id,
          alert_type: "custom_reminder",
          title: `Review ${asset.name} Position`,
          message: `Weekly check: Review ${asset.name} price and consider rebalancing`,
          due_date: nextCheck.toISOString(),
          reminder_date: nextCheck.toISOString(),
          days_before: 0,
          is_active: true,
          is_recurring: true,
          recurrence_pattern: "weekly",
        };

        const { data: existingCrypto } = await supabase
          .from("alerts")
          .select("id")
          .eq("user_id", uid)
          .eq("asset_id", asset.id)
          .eq("alert_type", "custom_reminder")
          .gte("due_date", now.toISOString())
          .ilike("title", `%Review%${asset.name}%`)
          .maybeSingle();

        if (!existingCrypto) {
          const { data, error } = await supabase
            .from("alerts")
            .insert(cryptoAlert)
            .select()
            .single();
          if (!error && data) alertsCreated.push(data);
        }
      }
    }

    // Generate portfolio-level risk alerts
    try {
      const { data: riskData } = await supabase.functions.invoke("risk-analysis");

      if (riskData) {
        const riskAlerts: any[] = [];

        // High risk alert
        if (riskData.overallRiskScore >= 7) {
          riskAlerts.push({
            user_id: uid,
            alert_type: "high_risk",
            severity: "high",
            title: "High Portfolio Risk",
            message: `Your portfolio has a risk score of ${riskData.overallRiskScore}/10. Consider rebalancing to reduce risk.`,
            risk_score: riskData.overallRiskScore,
            threshold_value: 7,
            current_value: riskData.overallRiskScore,
            data: { suggestions: riskData.suggestions },
            active: true,
          });
        }

        // Concentration risk
        if (riskData.concentrationRisk?.hasRisk) {
          riskAlerts.push({
            user_id: uid,
            alert_type: "concentration",
            severity: "medium",
            title: "Concentration Risk Detected",
            message: `${riskData.concentrationRisk.topAsset} represents ${riskData.concentrationRisk.topAssetPercent.toFixed(1)}% of your portfolio. Diversify to reduce risk.`,
            risk_score: riskData.concentrationRisk.topAssetPercent,
            threshold_value: 30,
            current_value: riskData.concentrationRisk.topAssetPercent,
            data: { topAsset: riskData.concentrationRisk.topAsset },
            active: true,
          });
        }

        // Low diversification
        if (riskData.diversificationScore < 50) {
          riskAlerts.push({
            user_id: uid,
            alert_type: "diversification",
            severity: "medium",
            title: "Low Diversification",
            message: `Your diversification score is ${riskData.diversificationScore}/100. Add variety across asset classes to improve portfolio health.`,
            risk_score: riskData.diversificationScore,
            threshold_value: 50,
            current_value: riskData.diversificationScore,
            data: { suggestions: riskData.suggestions },
            active: true,
          });
        }

        // Upsert risk alerts
        for (const alert of riskAlerts) {
          const { data, error } = await supabase
            .from("risk_alerts")
            .upsert(alert, { onConflict: "user_id,alert_type" })
            .select()
            .single();

          if (!error && data) alertsCreated.push({ ...data, source: "risk_analysis" });
        }
      }
    } catch (riskError) {
      console.warn("Risk analysis failed:", riskError);
      // Continue without risk alerts
    }

    return new Response(
      JSON.stringify({
        success: true,
        alertsCreated: alertsCreated.length,
        alerts: alertsCreated,
        message: `Successfully generated ${alertsCreated.length} alerts`,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("Auto-generate alerts error:", e);
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
