import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAlertNotifications } from "./useAlertNotifications";

// Create a client with service role key for edge functions
const supabaseWithServiceRole = () => {
  // This would normally use the service role key, but for security we'll keep it in env
  // For now, we'll use the regular client but handle auth differently
  return supabase;
};

export interface StockQuote {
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

export interface CryptoQuote {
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

export interface SearchResult {
  symbol: string;
  name: string;
  type: string;
  exchange: string;
}

export interface CompanyProfile {
  symbol: string;
  name: string;
  country: string;
  currency: string;
  exchange: string;
  industry: string;
  logo: string;
  marketCap: number;
  weburl: string;
}

export interface StockNews {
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

export function useMarketData() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { sendPriceAlert } = useAlertNotifications();

  const callEdgeFunction = useCallback(async (action: string, symbols: any[]) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const { data, error } = await supabase.functions.invoke('market-data', {
        body: { action, symbols },
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });

      if (error) {
        console.error('Edge function error:', error);
        
        // Check if it's a network error
        if (error.message?.includes('Network request failed') || 
            error.message?.includes('Failed to fetch')) {
          throw new Error('Network error: Unable to connect to market data service. Please check your internet connection.');
        }
        
        // Check if it's a deployment error
        if (error.message?.includes('Function not found') || 
            error.message?.includes('404')) {
          throw new Error('Market data service not available. Please contact support.');
        }
        
        throw new Error(error.message || 'Failed to fetch market data');
      }

      // Check if data contains an error
      if (data?.error) {
        throw new Error(data.error);
      }

      return data;
    } catch (err: any) {
      console.error(`Error calling edge function for ${action}:`, err);
      
      // Provide more helpful error messages
      if (err.message?.includes('Network request failed')) {
        throw new Error('Unable to connect to market data service. Please check your internet connection and try again.');
      }
      
      throw err;
    }
  }, []);

  const fetchStockQuote = useCallback(async (symbol: string): Promise<StockQuote | null> => {
    if (!symbol) return null;

    setLoading(true);
    setError(null);

    try {
      const data = await callEdgeFunction("quote", [symbol]);
      return data.quote || null;
    } catch (err: any) {
      // Silently fail for individual quotes - don't spam console
      const errorMsg = err.message || "Failed to fetch stock quote";
      
      // Only log if it's not a network error (to reduce noise)
      if (!errorMsg.includes('Network') && !errorMsg.includes('Unable to connect')) {
        console.error(`Error fetching quote for ${symbol}:`, err);
      }
      
      setError(errorMsg);
      return null;
    } finally {
      setLoading(false);
    }
  }, [callEdgeFunction]);

  const fetchBatchQuotes = useCallback(async (symbols: string[]): Promise<StockQuote[]> => {
    if (!symbols || symbols.length === 0) return [];

    setLoading(true);
    setError(null);

    try {
      const data = await callEdgeFunction("batch", symbols);
      return data.quotes || [];
    } catch (err: any) {
      // Silently fail for batch quotes - the app should continue working
      const errorMsg = err.message || "Failed to fetch batch quotes";
      
      // Only log once for batch operations
      if (!errorMsg.includes('Network') && !errorMsg.includes('Unable to connect')) {
        console.error("Error fetching batch quotes:", err);
      } else {
        console.warn("Market data service unavailable - using stored prices");
      }
      
      setError(errorMsg);
      return []; // Return empty array so app continues to work
    } finally {
      setLoading(false);
    }
  }, [callEdgeFunction]);

  const fetchCryptoQuote = useCallback(async (symbol: string): Promise<CryptoQuote | null> => {
    if (!symbol) return null;

    setLoading(true);
    setError(null);

    try {
      const data = await callEdgeFunction("crypto", [symbol]);
      return data.quote || null;
    } catch (err: any) {
      console.error(`Error fetching crypto quote for ${symbol}:`, err);
      setError(err.message || "Failed to fetch crypto quote");
      return null;
    } finally {
      setLoading(false);
    }
  }, [callEdgeFunction]);

  const searchSymbol = useCallback(async (query: string): Promise<SearchResult[]> => {
    if (!query || query.length < 1) return [];

    setLoading(true);
    setError(null);

    try {
      const data = await callEdgeFunction("search", [query]);
      return data.results || [];
    } catch (err: any) {
      console.error("Error searching symbols:", err);
      setError(err.message || "Failed to search symbols");
      return [];
    } finally {
      setLoading(false);
    }
  }, [callEdgeFunction]);

  const fetchCompanyProfile = useCallback(async (symbol: string): Promise<CompanyProfile | null> => {
    if (!symbol) return null;

    setLoading(true);
    setError(null);

    try {
      const data = await callEdgeFunction("company", [symbol]);
      return data.company || null;
    } catch (err: any) {
      // Don't log errors for common invalid symbols to reduce noise
      const quietSymbols = ['XAU', 'XAG', 'APLY', 'AAPD'];
      if (!quietSymbols.includes(symbol.toUpperCase())) {
        console.error(`Error fetching company profile for ${symbol}:`, err);
      }
      
      // Only set error if it's not a "not found" error
      if (!err.message?.includes("not found") && !err.message?.includes("404")) {
        setError(err.message || "Failed to fetch company profile");
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, [callEdgeFunction]);

  const fetchCompanyNews = useCallback(async (
    symbol: string,
    from?: string,
    to?: string
  ): Promise<StockNews[]> => {
    if (!symbol) return [];

    setLoading(true);
    setError(null);

    try {
      const data = await callEdgeFunction("company-news", [{ symbol, from, to }]);
      return data.news || [];
    } catch (err: any) {
      console.error(`Error fetching company news for ${symbol}:`, err);
      setError(err.message || "Failed to fetch company news");
      return [];
    } finally {
      setLoading(false);
    }
  }, [callEdgeFunction]);

  const fetchMarketNews = useCallback(async (category: string = "general"): Promise<StockNews[]> => {
    setLoading(true);
    setError(null);

    try {
      const data = await callEdgeFunction("market-news", [{ category }]);
      return data.news || [];
    } catch (err: any) {
      console.error("Error fetching market news:", err);
      setError(err.message || "Failed to fetch market news");
      return [];
    } finally {
      setLoading(false);
    }
  }, [callEdgeFunction]);

  const updateAllPrices = useCallback(async (): Promise<{
    success: boolean;
    updatedCount: number;
    totalAssets: number;
    errors?: Array<{ ticker: string; error: string }>;
  }> => {
    setLoading(true);
    setError(null);

    try {
      // Get user's assets with ticker symbols
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("Not authenticated");
      }

      const { data: assets, error: fetchError } = await supabase
        .from("assets")
        .select("id, ticker, quantity")
        .eq("user_id", user.id)
        .not("ticker", "is", null);

      if (fetchError) {
        throw fetchError;
      }

      if (!assets || assets.length === 0) {
        return {
          success: true,
          updatedCount: 0,
          totalAssets: 0,
        };
      }

      // Get quotes for all tickers
      const tickers = assets.map(a => a.ticker);
      const quotes = await fetchBatchQuotes(tickers);

      let updatedCount = 0;
      const errors: Array<{ ticker: string; error: string }> = [];

      // Update each asset with new price
      for (const asset of assets) {
        const quote = quotes.find(q => q.symbol === asset.ticker);
        
        if (quote && quote.price > 0) {
          const { error: updateError } = await supabase
            .from("assets")
            .update({
              current_value: quote.price,
              updated_at: new Date().toISOString(),
            })
            .eq("id", asset.id);

          if (updateError) {
            errors.push({
              ticker: asset.ticker,
              error: updateError.message,
            });
          } else {
            updatedCount++;
          }
        } else {
          errors.push({
            ticker: asset.ticker,
            error: "No quote data available",
          });
        }
      }

      return {
        success: true,
        updatedCount,
        totalAssets: assets.length,
        errors: errors.length > 0 ? errors : undefined,
      };
    } catch (err: any) {
      console.error("Error updating prices:", err);
      setError(err.message || "Failed to update prices");
      return {
        success: false,
        updatedCount: 0,
        totalAssets: 0,
        errors: [{ ticker: "ALL", error: err.message }],
      };
    } finally {
      setLoading(false);
    }
  }, [fetchBatchQuotes, sendPriceAlert]);

  return {
    fetchStockQuote,
    fetchBatchQuotes,
    fetchCryptoQuote,
    searchSymbol,
    fetchCompanyProfile,
    fetchCompanyNews,
    fetchMarketNews,
    updateAllPrices,
    loading,
    error,
  };
}
