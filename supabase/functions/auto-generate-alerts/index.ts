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

    // ═══════════════════════════════════════════════════════════
    // 1. FETCH ALL CALCULATION RESULTS & STOCK DATA
    // ═══════════════════════════════════════════════════════════
    
    // Fetch stocks for dividend tracking
    const { data: stocks } = await supabase
      .from("assets")
      .select("*")
      .eq("user_id", uid)
      .in("type", ["stocks", "Stocks"]);

    // Create dividend reminders for stocks (quarterly assumption)
    if (stocks && stocks.length > 0) {
      for (const stock of stocks) {
        // 1. Dividend reminder (quarterly)
        const nextQuarter = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3 + 3, 15);
        
        const dividendAlert = {
          user_id: uid,
          asset_id: stock.id,
          alert_type: "dividend_reminder",
          title: `Dividend Check: ${stock.name}`,
          message: `Check if ${stock.name} (${stock.ticker}) has declared dividends`,
          due_date: nextQuarter.toISOString(),
          reminder_date: new Date(nextQuarter.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString(),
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
          .eq("asset_id", stock.id)
          .eq("alert_type", "dividend_reminder")
          .gte("due_date", new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1).toISOString())
          .single();

        if (!existingDiv) {
          const { data, error } = await supabase.from("alerts").insert(dividendAlert).select().single();
          if (!error && data) alertsCreated.push(data);
        }

        // 2. Portfolio review reminder (annual)
        const nextYear = new Date(now.getFullYear() + 1, 0, 1);
        const reviewAlert = {
          user_id: uid,
          asset_id: stock.id,
          alert_type: "custom_reminder",
          title: `Review ${stock.name} Performance`,
          message: `Annual review: Evaluate ${stock.name} performance and decide if you should hold, buy more, or sell`,
          due_date: nextYear.toISOString(),
          reminder_date: new Date(nextYear.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString(),
          days_before: 14,
          is_active: true,
          is_recurring: true,
          recurrence_pattern: "yearly",
        };

        // Check if review alert already exists for this year
        const { data: existingReview } = await supabase
          .from("alerts")
          .select("id")
          .eq("user_id", uid)
          .eq("asset_id", stock.id)
          .eq("alert_type", "custom_reminder")
          .gte("due_date", new Date(now.getFullYear(), 0, 1).toISOString())
          .like("title", `%Review%${stock.name}%`)
          .single();

        if (!existingReview) {
          const { data, error } = await supabase.from("alerts").insert(reviewAlert).select().single();
          if (!error && data) alertsCreated.push(data);
        }
      }
    }
    
    const [
      realEstateRes,
      mutualFundRes,
      fixedIncomeRes,
      p2pRes,
      insuranceRes,
      startupRes,
      alternativeRes,
    ] = await Promise.all([
      supabase.functions.invoke("real-estate-calc"),
      supabase.functions.invoke("mutual-fund-calc"),
      supabase.functions.invoke("fixed-income-calc"),
      supabase.functions.invoke("p2p-lending-calc"),
      supabase.functions.invoke("insurance-calc"),
      supabase.functions.invoke("startup-calc"),
      supabase.functions.invoke("alternative-calc"),
    ]);

    // ═══════════════════════════════════════════════════════════
    // 2. PROCESS REAL ESTATE REMINDERS
    // ═══════════════════════════════════════════════════════════
    
    if (realEstateRes.data?.calculations) {
      for (const calc of realEstateRes.data.calculations) {
        if (calc.reminders) {
          for (const reminder of calc.reminders) {
            const alertData = {
              user_id: uid,
              asset_id: calc.id,
              alert_type: reminder.type === "rent_due" ? "rent_reminder" :
                         reminder.type === "property_tax" ? "property_tax_reminder" :
                         reminder.type === "loan_emi" ? "emi_reminder" : "custom_reminder",
              title: reminder.message,
              message: `${reminder.message} - ${calc.property_name}`,
              due_date: reminder.date,
              reminder_date: new Date(new Date(reminder.date).getTime() - 3 * 24 * 60 * 60 * 1000).toISOString(),
              days_before: 3,
              is_active: true,
              is_recurring: reminder.type === "rent_due" || reminder.type === "loan_emi",
              recurrence_pattern: reminder.type === "rent_due" || reminder.type === "loan_emi" ? "monthly" : null,
            };

            // Check if alert already exists
            const { data: existing } = await supabase
              .from("alerts")
              .select("id")
              .eq("user_id", uid)
              .eq("asset_id", calc.id)
              .eq("alert_type", alertData.alert_type)
              .eq("due_date", alertData.due_date)
              .single();

            if (!existing) {
              const { data, error } = await supabase.from("alerts").insert(alertData).select().single();
              if (!error && data) alertsCreated.push(data);
            }
          }
        }
      }
    }

    // ═══════════════════════════════════════════════════════════
    // 3. PROCESS MUTUAL FUND REMINDERS
    // ═══════════════════════════════════════════════════════════
    
    if (mutualFundRes.data?.calculations) {
      for (const calc of mutualFundRes.data.calculations) {
        if (calc.reminders) {
          for (const reminder of calc.reminders) {
            const alertData = {
              user_id: uid,
              asset_id: calc.id,
              alert_type: "sip_reminder",
              title: reminder.message,
              message: `${reminder.message} - ${calc.fund_name}`,
              due_date: reminder.date,
              reminder_date: new Date(new Date(reminder.date).getTime() - 2 * 24 * 60 * 60 * 1000).toISOString(),
              days_before: 2,
              is_active: true,
              is_recurring: true,
              recurrence_pattern: "monthly",
            };

            const { data: existing } = await supabase
              .from("alerts")
              .select("id")
              .eq("user_id", uid)
              .eq("asset_id", calc.id)
              .eq("alert_type", "sip_reminder")
              .gte("due_date", new Date(now.getFullYear(), now.getMonth(), 1).toISOString())
              .single();

            if (!existing) {
              const { data, error } = await supabase.from("alerts").insert(alertData).select().single();
              if (!error && data) alertsCreated.push(data);
            }
          }
        }
      }
    }

    // ═══════════════════════════════════════════════════════════
    // 4. PROCESS FIXED INCOME REMINDERS
    // ═══════════════════════════════════════════════════════════
    
    if (fixedIncomeRes.data?.calculations) {
      for (const calc of fixedIncomeRes.data.calculations) {
        if (calc.reminders) {
          for (const reminder of calc.reminders) {
            const alertData = {
              user_id: uid,
              asset_id: calc.id,
              alert_type: reminder.type === "maturity" || reminder.type === "maturity_date" 
                ? "maturity_reminder" 
                : "payment_reminder",
              title: reminder.message,
              message: `${reminder.message} - ${calc.instrument_name}`,
              due_date: reminder.date,
              reminder_date: reminder.type === "maturity" 
                ? new Date(new Date(reminder.date).getTime() - 30 * 24 * 60 * 60 * 1000).toISOString()
                : new Date(new Date(reminder.date).getTime() - 7 * 24 * 60 * 60 * 1000).toISOString(),
              days_before: reminder.type === "maturity" ? 30 : 7,
              is_active: true,
              is_recurring: reminder.type === "interest_payout",
              recurrence_pattern: reminder.type === "interest_payout" ? "quarterly" : null,
            };

            const { data: existing } = await supabase
              .from("alerts")
              .select("id")
              .eq("user_id", uid)
              .eq("asset_id", calc.id)
              .eq("alert_type", alertData.alert_type)
              .eq("due_date", alertData.due_date)
              .single();

            if (!existing) {
              const { data, error } = await supabase.from("alerts").insert(alertData).select().single();
              if (!error && data) alertsCreated.push(data);
            }
          }
        }
      }
    }

    // ═══════════════════════════════════════════════════════════
    // 5. PROCESS P2P LENDING REMINDERS
    // ═══════════════════════════════════════════════════════════
    
    if (p2pRes.data?.calculations) {
      for (const calc of p2pRes.data.calculations) {
        if (calc.reminders) {
          for (const reminder of calc.reminders) {
            const alertData = {
              user_id: uid,
              asset_id: calc.id,
              alert_type: reminder.type === "high_default_risk" ? "custom_reminder" : "payment_reminder",
              title: reminder.message,
              message: `${reminder.message} - ${calc.platform_name}`,
              due_date: reminder.date,
              reminder_date: new Date(new Date(reminder.date).getTime() - 3 * 24 * 60 * 60 * 1000).toISOString(),
              days_before: 3,
              is_active: true,
              is_recurring: reminder.type === "emi_receipt",
              recurrence_pattern: reminder.type === "emi_receipt" ? "monthly" : null,
            };

            const { data: existing } = await supabase
              .from("alerts")
              .select("id")
              .eq("user_id", uid)
              .eq("asset_id", calc.id)
              .eq("alert_type", alertData.alert_type)
              .eq("due_date", alertData.due_date)
              .single();

            if (!existing) {
              const { data, error } = await supabase.from("alerts").insert(alertData).select().single();
              if (!error && data) alertsCreated.push(data);
            }
          }
        }
      }
    }

    // ═══════════════════════════════════════════════════════════
    // 6. PROCESS INSURANCE REMINDERS
    // ═══════════════════════════════════════════════════════════
    
    if (insuranceRes.data?.calculations) {
      for (const calc of insuranceRes.data.calculations) {
        if (calc.reminders) {
          for (const reminder of calc.reminders) {
            const alertData = {
              user_id: uid,
              asset_id: calc.id,
              alert_type: reminder.type === "premium_due" ? "payment_reminder" : "maturity_reminder",
              title: reminder.message,
              message: `${reminder.message} - ${calc.policy_name}`,
              due_date: reminder.date,
              reminder_date: reminder.type === "premium_due"
                ? new Date(new Date(reminder.date).getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()
                : new Date(new Date(reminder.date).getTime() - 30 * 24 * 60 * 60 * 1000).toISOString(),
              days_before: reminder.type === "premium_due" ? 7 : 30,
              is_active: true,
              is_recurring: reminder.type === "premium_due",
              recurrence_pattern: reminder.type === "premium_due" ? calc.premium_frequency : null,
            };

            const { data: existing } = await supabase
              .from("alerts")
              .select("id")
              .eq("user_id", uid)
              .eq("asset_id", calc.id)
              .eq("alert_type", alertData.alert_type)
              .eq("due_date", alertData.due_date)
              .single();

            if (!existing) {
              const { data, error } = await supabase.from("alerts").insert(alertData).select().single();
              if (!error && data) alertsCreated.push(data);
            }
          }
        }
      }
    }

    // ═══════════════════════════════════════════════════════════
    // 7. PROCESS STARTUP & ALTERNATIVE REMINDERS
    // ═══════════════════════════════════════════════════════════
    
    const otherReminders = [
      { data: startupRes.data, nameField: "startup_name" },
      { data: alternativeRes.data, nameField: "asset_name" },
    ];

    for (const { data: resData, nameField } of otherReminders) {
      if (resData?.calculations) {
        for (const calc of resData.calculations) {
          if (calc.reminders) {
            for (const reminder of calc.reminders) {
              const alertData = {
                user_id: uid,
                asset_id: calc.id,
                alert_type: "custom_reminder",
                title: reminder.message,
                message: `${reminder.message} - ${calc[nameField]}`,
                due_date: reminder.date,
                reminder_date: new Date(new Date(reminder.date).getTime() - 14 * 24 * 60 * 60 * 1000).toISOString(),
                days_before: 14,
                is_active: true,
                is_recurring: reminder.type === "valuation_update" || reminder.type === "valuation_review",
                recurrence_pattern: reminder.type === "valuation_update" || reminder.type === "valuation_review" ? "semi-annual" : null,
              };

              const { data: existing } = await supabase
                .from("alerts")
                .select("id")
                .eq("user_id", uid)
                .eq("asset_id", calc.id)
                .eq("alert_type", "custom_reminder")
                .eq("due_date", alertData.due_date)
                .single();

              if (!existing) {
                const { data, error } = await supabase.from("alerts").insert(alertData).select().single();
                if (!error && data) alertsCreated.push(data);
              }
            }
          }
        }
      }
    }

    // ═══════════════════════════════════════════════════════════
    // 8. GENERATE RISK-BASED ALERTS
    // ═══════════════════════════════════════════════════════════
    
    const riskRes = await supabase.functions.invoke("risk-analysis");
    
    if (riskRes.data) {
      const riskData = riskRes.data;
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

      // High volatility
      if (riskData.volatilityRisk?.level === "High") {
        riskAlerts.push({
          user_id: uid,
          alert_type: "volatility",
          severity: "medium",
          title: "High Volatility Warning",
          message: `Your portfolio may fluctuate ±${riskData.volatilityRisk.estimatedSwing}% annually. Consider adding stable assets.`,
          risk_score: riskData.volatilityRisk.score,
          threshold_value: 0.65,
          current_value: riskData.volatilityRisk.score,
          data: { estimatedSwing: riskData.volatilityRisk.estimatedSwing },
          active: true,
        });
      }

      // Low liquidity
      if (riskData.liquidityRisk?.illiquidPercent > 40) {
        riskAlerts.push({
          user_id: uid,
          alert_type: "liquidity",
          severity: "low",
          title: "Limited Liquidity",
          message: `${riskData.liquidityRisk.illiquidPercent.toFixed(1)}% of your portfolio has limited liquidity. Emergency access may be difficult.`,
          risk_score: riskData.liquidityRisk.illiquidPercent,
          threshold_value: 40,
          current_value: riskData.liquidityRisk.illiquidPercent,
          data: { liquidityScore: riskData.liquidityRisk.score },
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

    // ═══════════════════════════════════════════════════════════
    // 8. SEND NOTIFICATIONS FOR CRITICAL ALERTS
    // ═══════════════════════════════════════════════════════════
    
    // Send immediate notifications for high-priority alerts
    const criticalAlerts = alertsCreated.filter(alert => 
      alert.alert_type === "maturity_reminder" || 
      alert.alert_type === "high_risk" ||
      alert.alert_type === "concentration"
    );

    if (criticalAlerts.length > 0) {
      console.log(`Sending immediate notifications for ${criticalAlerts.length} critical alerts`);
      
      for (const alert of criticalAlerts) {
        try {
          // Get user's notification preferences
          const { data: preferences } = await supabase
            .from("alert_preferences")
            .select("delivery_method, enabled")
            .eq("user_id", uid)
            .eq("alert_type", "reminders")
            .eq("enabled", true)
            .single();

          if (preferences) {
            // Get user profile and email
            const { data: profile } = await supabase
              .from("user_profiles")
              .select("phone_number")
              .eq("user_id", uid)
              .single();

            const { data: { user } } = await supabase.auth.getUser();
            const userEmail = user?.email;

            // Send email if enabled
            if ((preferences.delivery_method === "email" || preferences.delivery_method === "both") && userEmail) {
              await supabase.functions.invoke('send-email', {
                body: {
                  to: userEmail,
                  subject: `🚨 ${alert.title}`,
                  message: `${alert.message}\n\nThis is an automated alert from your Investment Tracking App.`,
                }
              });
            }

            // Send SMS if enabled and phone number exists
            if ((preferences.delivery_method === "sms" || preferences.delivery_method === "both") && profile?.phone_number) {
              await supabase.functions.invoke('send-sms', {
                body: {
                  to: profile.phone_number,
                  message: `🚨 ${alert.title}: ${alert.message}`,
                }
              });
            }
          }
        } catch (notificationError) {
          console.error(`Failed to send notification for alert ${alert.id}:`, notificationError);
          // Don't fail the whole process if notification fails
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        alertsCreated: alertsCreated.length,
        alerts: alertsCreated,
        notificationsSent: criticalAlerts.length,
        message: `Successfully generated ${alertsCreated.length} alerts and sent ${criticalAlerts.length} notifications`,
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
