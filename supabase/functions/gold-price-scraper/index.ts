import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface MetalConfig {
  name: string;
  url: string;
  metal: string;
}

const METALS: MetalConfig[] = [
  { name: "Gold", url: "https://www.apmex.com/gold-price", metal: "gold" },
  { name: "Silver", url: "https://www.apmex.com/silver-price", metal: "silver" },
  { name: "Platinum", url: "https://www.apmex.com/platinum-price", metal: "platinum" },
];

async function scrapeMetal(config: MetalConfig): Promise<{
  price_usd: number;
  change_usd: number;
  change_percent: number;
}> {
  const response = await fetch(config.url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch ${config.name} page: ${response.status}`);
  }

  const html = await response.text();

  // Extract price from data-usd-price attribute in metal-priceask span
  const priceMatch = html.match(/id="metal-priceask"[^>]*data-usd-price="([^"]+)"/);
  if (!priceMatch) {
    throw new Error(`Could not find ${config.name} price on page`);
  }
  const price_usd = parseFloat(priceMatch[1]);

  // Extract change USD - look in the ask-bid section for daily change
  let change_usd = 0;
  const dailyChangeMatch = html.match(/Change:\s*<span[^>]*>\s*<span>[^<]*<\/span>\s*<span[^>]*data-usd-price="([^"]+)"/);
  if (dailyChangeMatch) {
    change_usd = parseFloat(dailyChangeMatch[1]);
    // Check if negative
    const negativeCheck = html.match(/Change:\s*<span[^>]*class="[^"]*red[^"]*"[^>]*>/);
    if (negativeCheck) change_usd = -Math.abs(change_usd);
  } else {
    // Fallback: use metal-change-usd
    const changeUsdMatch = html.match(/id="metal-change-usd"[\s\S]*?data-usd-price="([^"]+)"/);
    if (changeUsdMatch) change_usd = parseFloat(changeUsdMatch[1]);
  }

  // Extract change percent from the ask-bid section
  let change_percent = 0;
  const dailyPctMatch = html.match(/Change:[\s\S]*?([+-]?\d+\.\d+)%/);
  if (dailyPctMatch) {
    change_percent = parseFloat(dailyPctMatch[1]);
  } else {
    const changePctMatch = html.match(/id="metal-change-pt"[^>]*>([^<]+)</);
    if (changePctMatch) {
      change_percent = parseFloat(changePctMatch[1].replace("%", "").trim());
    }
  }

  return { price_usd, change_usd, change_percent };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Optionally accept a specific metal to scrape
    let metalFilter: string[] | null = null;
    try {
      const body = await req.json();
      if (body?.metals && Array.isArray(body.metals)) {
        metalFilter = body.metals;
      }
    } catch { /* no body, scrape all */ }

    const metalsToScrape = metalFilter
      ? METALS.filter(m => metalFilter!.includes(m.metal))
      : METALS;

    const results: any[] = [];
    const errors: string[] = [];

    for (const metalConfig of metalsToScrape) {
      try {
        const scraped = await scrapeMetal(metalConfig);
        console.log(`${metalConfig.name} price scraped: $${scraped.price_usd}, change: $${scraped.change_usd} (${scraped.change_percent}%)`);

        const { data, error } = await supabase.from("gold_prices").insert({
          price_usd: scraped.price_usd,
          change_usd: scraped.change_usd,
          change_percent: scraped.change_percent,
          metal: metalConfig.metal,
          source: "apmex",
          fetched_at: new Date().toISOString(),
        }).select().single();

        if (error) {
          errors.push(`${metalConfig.name}: ${error.message}`);
        } else {
          results.push({
            metal: metalConfig.metal,
            price_usd: scraped.price_usd,
            change_usd: scraped.change_usd,
            change_percent: scraped.change_percent,
            fetched_at: data.fetched_at,
          });
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Unknown error";
        errors.push(`${metalConfig.name}: ${msg}`);
        console.error(`Error scraping ${metalConfig.name}:`, msg);
      }
    }

    return new Response(
      JSON.stringify({
        success: results.length > 0,
        prices: results,
        errors: errors.length > 0 ? errors : undefined,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("Metal price scraper error:", e);
    return new Response(
      JSON.stringify({ success: false, error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
