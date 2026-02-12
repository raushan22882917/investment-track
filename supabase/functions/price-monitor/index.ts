import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const FINNHUB_API_KEY = Deno.env.get("FINNHUB_API_KEY");

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Get all active price targets
    const { data: targets, error: targetsError } = await supabase
      .from("price_targets")
      .select("*, assets(name, ticker, type)")
      .eq("active", true)
      .is("triggered_at", null);

    if (targetsError) throw targetsError;

    if (!targets || targets.length === 0) {
      return new Response(JSON.stringify({ message: "No active price targets" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const triggeredAlerts: any[] = [];

    // Group targets by ticker for efficient API calls
    const tickerMap = new Map<string, any[]>();
    for (const target of targets) {
      const ticker = target.assets?.ticker || target.ticker;
      if (!tickerMap.has(ticker)) {
        tickerMap.set(ticker, []);
      }
      tickerMap.get(ticker)!.push(target);
    }

    // Check each ticker's current price
    for (const [ticker, tickerTargets] of tickerMap.entries()) {
      try {
        // Fetch current price from Finnhub
        const response = await fetch(
          `https://finnhub.io/api/v1/quote?symbol=${ticker}&token=${FINNHUB_API_KEY}`
        );
        const data = await response.json();

        if (!data || !data.c) continue;

        const currentPrice = data.c;

        // Check each target for this ticker
        for (const target of tickerTargets) {
          const targetPrice = Number(target.target_price);
          let triggered = false;

          if (target.direction === "above" && currentPrice >= targetPrice) {
            triggered = true;
          } else if (target.direction === "below" && currentPrice <= targetPrice) {
            triggered = true;
          }

          if (triggered) {
            // Mark target as triggered
            await supabase
              .from("price_targets")
              .update({ triggered_at: new Date().toISOString() })
              .eq("id", target.id);

            // Create alert in alert_history
            await supabase.from("alert_history").insert({
              user_id: target.user_id,
              alert_type: "price_target",
              severity: "medium",
              title: "Price Target Hit",
              message: `${target.assets?.name || ticker} ${target.direction === "above" ? "reached" : "dropped to"} $${currentPrice.toFixed(2)} (target: $${targetPrice.toFixed(2)})`,
              data: {
                ticker,
                current_price: currentPrice,
                target_price: targetPrice,
                direction: target.direction,
                asset_id: target.asset_id,
              },
              read: false,
              dismissed: false,
            });

            triggeredAlerts.push({
              ticker,
              currentPrice,
              targetPrice,
              direction: target.direction,
              userId: target.user_id,
            });
          }
        }
      } catch (error) {
        console.error(`Error checking price for ${ticker}:`, error);
      }
    }

    return new Response(
      JSON.stringify({
        message: "Price monitoring complete",
        checked: tickerMap.size,
        triggered: triggeredAlerts.length,
        alerts: triggeredAlerts,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("Price monitor error:", e);
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
