import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

interface StockQuote {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  high: number;
  low: number;
  open: number;
  previousClose: number;
  timestamp: number;
}

interface CryptoQuote {
  symbol: string;
  price: number;
  change24h: number;
  changePercent24h: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  marketCap: number;
  timestamp?: number;
}

interface StockNews {
  category: string;
  datetime: number;
  headline: string;
  id: number;
  image: string;
  related: string;
  source: string;
  summary: string;
  url: string;
}

serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    console.log("Edge function received body:", body);

    const { action, symbols } = body;
    const FINNHUB_API_KEY = Deno.env.get("FINNHUB_API_KEY");

    if (!FINNHUB_API_KEY) {
      console.error("FINNHUB_API_KEY not configured");
      return new Response(
        JSON.stringify({ 
          error: "Finnhub API key not configured. Please set FINNHUB_API_KEY environment variable.",
          setupRequired: true,
          setupUrl: "https://github.com/your-repo/blob/main/FINNHUB_SETUP.md"
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if it's the demo key (which doesn't work)
    if (FINNHUB_API_KEY === "demo" || FINNHUB_API_KEY.length < 20) {
      console.error("Invalid or demo Finnhub API key");
      return new Response(
        JSON.stringify({ 
          error: "Invalid Finnhub API key. Please use a valid API key from Finnhub.io",
          setupRequired: true,
          setupUrl: "https://github.com/your-repo/blob/main/FINNHUB_SETUP.md"
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    switch (action) {
      case "quote": {
        // Get stock quote from Finnhub
        const symbol = symbols[0]?.toUpperCase();
        const response = await fetch(
          `https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${FINNHUB_API_KEY}`
        );
        const data = await response.json();

        if (data.c === 0 && data.h === 0) {
          return new Response(
            JSON.stringify({ error: "Symbol not found", symbol }),
            { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const quote: StockQuote = {
          symbol,
          price: data.c,
          change: data.d,
          changePercent: data.dp,
          high: data.h,
          low: data.l,
          open: data.o,
          previousClose: data.pc,
          timestamp: data.t * 1000,
        };

        return new Response(JSON.stringify({ quote }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "batch": {
        // Get multiple stock quotes
        const quotes: StockQuote[] = [];

        for (const symbol of symbols.slice(0, 10)) {
          try {
            const response = await fetch(
              `https://finnhub.io/api/v1/quote?symbol=${symbol.toUpperCase()}&token=${FINNHUB_API_KEY}`
            );
            const data = await response.json();

            if (data.c > 0) {
              quotes.push({
                symbol: symbol.toUpperCase(),
                price: data.c,
                change: data.d,
                changePercent: data.dp,
                high: data.h,
                low: data.l,
                open: data.o,
                previousClose: data.pc,
                timestamp: data.t * 1000,
              });
            }
          } catch (e) {
            console.error(`Error fetching ${symbol}:`, e);
          }
        }

        return new Response(JSON.stringify({ quotes }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "crypto": {
        // Get crypto quote
        const symbol = symbols[0]?.toUpperCase();

        // Common crypto symbols mapping
        const cryptoMappings: Record<string, string> = {
          'BTC': 'BINANCE:BTCUSDT',
          'ETH': 'BINANCE:ETHUSDT',
          'BNB': 'BINANCE:BNBUSDT',
          'ADA': 'BINANCE:ADAUSDT',
          'SOL': 'BINANCE:SOLUSDT',
          'XRP': 'BINANCE:XRPUSDT',
          'DOT': 'BINANCE:DOTUSDT',
          'DOGE': 'BINANCE:DOGEUSDT',
          'AVAX': 'BINANCE:AVAXUSDT',
          'MATIC': 'BINANCE:MATICUSDT',
        };

        const finnhubSymbol = cryptoMappings[symbol] || `BINANCE:${symbol}USDT`;

        const response = await fetch(
          `https://finnhub.io/api/v1/quote?symbol=${finnhubSymbol}&token=${FINNHUB_API_KEY}`
        );
        const data = await response.json();

        if (data.c === 0 && data.h === 0) {
          return new Response(
            JSON.stringify({ error: "Crypto symbol not found", symbol }),
            { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const quote: CryptoQuote = {
          symbol,
          price: data.c,
          change24h: data.d,
          changePercent24h: data.dp,
          high24h: data.h,
          low24h: data.l,
          volume24h: 0,
          marketCap: 0,
          timestamp: data.t * 1000,
        };

        return new Response(JSON.stringify({ quote }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "search": {
        // Search for symbols
        const query = symbols[0];
        const response = await fetch(
          `https://finnhub.io/api/v1/search?q=${encodeURIComponent(query)}&token=${FINNHUB_API_KEY}`
        );
        const data = await response.json();

        const results = (data.result || []).slice(0, 10).map((r: any) => ({
          symbol: r.symbol,
          description: r.description,
          type: r.type,
          exchange: r.displaySymbol,
        }));

        return new Response(JSON.stringify({ results }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "company": {
        // Get company profile
        const symbol = symbols[0]?.toUpperCase();
        
        // Skip invalid symbols
        if (!symbol || symbol.length < 1) {
          return new Response(
            JSON.stringify({ error: "Invalid symbol", symbol }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // Handle special cases
        if (symbol === "XAU" || symbol === "XAG") {
          // Gold and Silver - return commodity profile
          return new Response(
            JSON.stringify({
              company: {
                symbol: symbol,
                name: symbol === "XAU" ? "Gold" : "Silver",
                country: "Global",
                currency: "USD",
                exchange: "COMEX",
                industry: "Precious Metals",
                logo: null,
                marketCap: null,
                weburl: null,
              },
            }),
            {
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        }

        try {
          const response = await fetch(
            `https://finnhub.io/api/v1/stock/profile2?symbol=${symbol}&token=${FINNHUB_API_KEY}`
          );
          
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
          }
          
          const data = await response.json();

          if (!data.name) {
            console.log(`Company not found for symbol: ${symbol}`);
            return new Response(
              JSON.stringify({ error: "Company not found", symbol }),
              { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }

          return new Response(
            JSON.stringify({
              company: {
                symbol: data.ticker,
                name: data.name,
                country: data.country,
                currency: data.currency,
                exchange: data.exchange,
                industry: data.finnhubIndustry,
                logo: data.logo,
                marketCap: data.marketCapitalization,
                weburl: data.weburl,
              },
            }),
            {
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        } catch (error) {
          console.error(`Error fetching company profile for ${symbol}:`, error);
          return new Response(
            JSON.stringify({ error: "Failed to fetch company profile", symbol, details: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }

      case "company-news": {
        // Get company news
        const params = symbols[0] || {};
        const { symbol, from, to } = params;

        if (!symbol) {
          return new Response(
            JSON.stringify({ error: "Missing required parameter: symbol" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const fromDate = from || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        const toDate = to || new Date().toISOString().split('T')[0];

        const response = await fetch(
          `https://finnhub.io/api/v1/company-news?symbol=${symbol}&from=${fromDate}&to=${toDate}&token=${FINNHUB_API_KEY}`
        );
        const data = await response.json();

        const news: StockNews[] = data.map((item: any) => ({
          category: item.category,
          datetime: item.datetime,
          headline: item.headline,
          id: item.id,
          image: item.image,
          related: item.related,
          source: item.source,
          summary: item.summary,
          url: item.url,
        }));

        return new Response(JSON.stringify({ news }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "market-news": {
        // Get general market news
        const { category = "general" } = symbols[0] || {};
        const response = await fetch(
          `https://finnhub.io/api/v1/news?category=${category}&token=${FINNHUB_API_KEY}`
        );
        const data = await response.json();

        const news: StockNews[] = data.map((item: any) => ({
          category: item.category,
          datetime: item.datetime,
          headline: item.headline,
          id: item.id,
          image: item.image,
          related: item.related,
          source: item.source,
          summary: item.summary,
          url: item.url,
        }));

        return new Response(JSON.stringify({ news }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      default:
        return new Response(
          JSON.stringify({ error: "Invalid action" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
    }
  } catch (e) {
    console.error("Market data error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
