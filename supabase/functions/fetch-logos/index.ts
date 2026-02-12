import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Sample logo data for common stocks
const sampleLogos = [
  { Symbol: "AAPL", company_name: "Apple Inc.", LogoURL: "https://logo.clearbit.com/apple.com" },
  { Symbol: "GOOGL", company_name: "Alphabet Inc.", LogoURL: "https://logo.clearbit.com/google.com" },
  { Symbol: "MSFT", company_name: "Microsoft Corporation", LogoURL: "https://logo.clearbit.com/microsoft.com" },
  { Symbol: "AMZN", company_name: "Amazon.com Inc.", LogoURL: "https://logo.clearbit.com/amazon.com" },
  { Symbol: "TSLA", company_name: "Tesla Inc.", LogoURL: "https://logo.clearbit.com/tesla.com" },
  { Symbol: "META", company_name: "Meta Platforms Inc.", LogoURL: "https://logo.clearbit.com/meta.com" },
  { Symbol: "NVDA", company_name: "NVIDIA Corporation", LogoURL: "https://logo.clearbit.com/nvidia.com" },
  { Symbol: "JPM", company_name: "JPMorgan Chase & Co.", LogoURL: "https://logo.clearbit.com/jpmorgan.com" },
  { Symbol: "V", company_name: "Visa Inc.", LogoURL: "https://logo.clearbit.com/visa.com" },
  { Symbol: "JNJ", company_name: "Johnson & Johnson", LogoURL: "https://logo.clearbit.com/jnj.com" },
];

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { action } = await req.json();

    if (action === "populate") {
      // This would normally connect to your database
      // For now, return the sample data
      return new Response(
        JSON.stringify({
          success: true,
          data: sampleLogos,
          message: "Sample logos data ready for import",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({
        success: false,
        error: "Invalid action",
      }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in fetch-logos function:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
