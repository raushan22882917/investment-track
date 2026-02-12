import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { user_id, revenuecat_data } = await req.json();

    if (!user_id || !revenuecat_data) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: user_id, revenuecat_data" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Extract entitlement information
    const entitlements = revenuecat_data.entitlements?.all || {};
    const proEntitlement = entitlements['pro'];
    const premiumEntitlement = entitlements['premium'];

    let status = 'basic';
    let entitlementId = 'basic';
    let expirationDate: string | undefined;
    let willRenew = false;
    let isTrial = false;
    let productId: string | undefined;
    let store: string | undefined;
    let latestPurchaseInfo: any = undefined;
    let managementUrl = revenuecat_data.managementURL;

    if (premiumEntitlement?.isActive) {
      status = 'premium';
      entitlementId = 'premium';
      expirationDate = premiumEntitlement.expirationDate;
      willRenew = premiumEntitlement.willRenew;
      productId = premiumEntitlement.productIdentifier;
      store = premiumEntitlement.store;
      latestPurchaseInfo = premiumEntitlement;
    } else if (proEntitlement?.isActive) {
      status = 'pro';
      entitlementId = 'pro';
      expirationDate = proEntitlement.expirationDate;
      willRenew = proEntitlement.willRenew;
      productId = proEntitlement.productIdentifier;
      store = proEntitlement.store;
      latestPurchaseInfo = proEntitlement;
      
      if (proEntitlement.periodType === 'TRIAL') {
        isTrial = true;
      }
    } else {
      // Check if previously had subscription but now expired
      const hasExpiredEntitlement = Object.values(entitlements).some(
        (ent: any) => !ent.isActive && ent.expirationDate && new Date(ent.expirationDate) < new Date()
      );
      
      if (hasExpiredEntitlement) {
        status = 'expired';
      }
    }

    const subscriptionData = {
      user_id,
      status,
      entitlement_id: entitlementId,
      product_id: productId,
      expiration_date: expirationDate,
      original_purchase_date: revenuecat_data.firstSeen,
      store,
      is_trial: isTrial,
      will_renew: willRenew,
      latest_purchase_info: latestPurchaseInfo,
      management_url: managementUrl,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("subscriptions")
      .upsert(subscriptionData, {
        onConflict: 'user_id'
      })
      .select()
      .single();

    if (error) {
      console.error("Database error:", error);
      throw error;
    }

    console.log(`Subscription synced for user ${user_id}: status=${status}`);

    return new Response(
      JSON.stringify({
        success: true,
        subscription: data,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error syncing subscription:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
