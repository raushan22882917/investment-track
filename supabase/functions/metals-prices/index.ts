import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

interface MetalsResponse {
  status: string;
  currency: string;
  unit: string;
  metals: {
    gold: number;
    silver: number;
    platinum: number;
    palladium?: number;
    copper?: number;
    aluminum?: number;
    zinc?: number;
    nickel?: number;
    lead?: number;
    tin?: number;
  };
  timestamp: string;
}

interface MetalsData {
  gold: number;
  silver: number;
  platinum: number;
  palladium?: number;
  timestamp: string;
}

serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const METALS_API_KEY = Deno.env.get("METALS_API_KEY");

    if (!METALS_API_KEY) {
      console.log("METALS_API_KEY not configured, using fallback prices");
      return getFallbackPrices();
    }

    const url = new URL(req.url);
    const currency = url.searchParams.get("currency") || "USD";
    const unit = url.searchParams.get("unit") || "toz"; // troy ounce

    console.log(`Fetching metals prices in ${currency} per ${unit}`);

    // Fetch from Metals.dev API
    const response = await fetch(
      `https://api.metals.dev/v1/latest?api_key=${METALS_API_KEY}&currency=${currency}&unit=${unit}`
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Metals API error:", response.status, errorText);
      console.log("Using fallback prices due to API failure");
      return getFallbackPrices();
    }

    const data: MetalsResponse = await response.json();

    if (data.status !== "success") {
      console.log("Metals API returned non-success status, using fallback prices");
      return getFallbackPrices();
    }

    // Extract relevant metals data
    const metalsData: MetalsData = {
      gold: data.metals.gold,
      silver: data.metals.silver,
      platinum: data.metals.platinum,
      palladium: data.metals.palladium,
      timestamp: data.timestamp,
    };

    console.log("Successfully fetched metals prices:", {
      gold: metalsData.gold,
      silver: metalsData.silver,
      platinum: metalsData.platinum,
      timestamp: metalsData.timestamp,
    });

    return new Response(
      JSON.stringify({
        success: true,
        data: metalsData,
        currency,
        unit,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in metals-prices function:", error);
    console.log("Using fallback prices due to error");
    return getFallbackPrices();
  }
});

// Fallback prices function
function getFallbackPrices() {
  const fallbackData: MetalsData = {
    gold: 2034.50,  // Approximate current gold price
    silver: 23.75,  // Approximate current silver price
    platinum: 945.25, // Approximate current platinum price
    palladium: 1025.50, // Approximate current palladium price
    timestamp: new Date().toISOString(),
  };

  return new Response(
    JSON.stringify({
      success: true,
      data: fallbackData,
      currency: "USD",
      unit: "toz",
      fallback: true,
    }),
    {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    }
  );
}
