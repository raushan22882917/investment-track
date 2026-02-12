import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export interface ForexQuote {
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

export interface ForexPair {
  symbol: string;
  baseCurrency: string;
  quoteCurrency: string;
  name: string;
  category: string;
}

// Common forex pairs with their proper symbols
export const FOREX_PAIRS: ForexPair[] = [
  { symbol: "EURUSD", baseCurrency: "EUR", quoteCurrency: "USD", name: "Euro/US Dollar", category: "Major" },
  { symbol: "GBPUSD", baseCurrency: "GBP", quoteCurrency: "USD", name: "British Pound/US Dollar", category: "Major" },
  { symbol: "USDJPY", baseCurrency: "USD", quoteCurrency: "JPY", name: "US Dollar/Japanese Yen", category: "Major" },
  { symbol: "USDCHF", baseCurrency: "USD", quoteCurrency: "CHF", name: "US Dollar/Swiss Franc", category: "Major" },
  { symbol: "AUDUSD", baseCurrency: "AUD", quoteCurrency: "USD", name: "Australian Dollar/US Dollar", category: "Major" },
  { symbol: "USDCAD", baseCurrency: "USD", quoteCurrency: "CAD", name: "US Dollar/Canadian Dollar", category: "Major" },
  { symbol: "NZDUSD", baseCurrency: "NZD", quoteCurrency: "USD", name: "New Zealand Dollar/US Dollar", category: "Major" },
  { symbol: "EURGBP", baseCurrency: "EUR", quoteCurrency: "GBP", name: "Euro/British Pound", category: "Cross" },
  { symbol: "EURJPY", baseCurrency: "EUR", quoteCurrency: "JPY", name: "Euro/Japanese Yen", category: "Cross" },
  { symbol: "GBPJPY", baseCurrency: "GBP", quoteCurrency: "JPY", name: "British Pound/Japanese Yen", category: "Cross" },
  { symbol: "EURCHF", baseCurrency: "EUR", quoteCurrency: "CHF", name: "Euro/Swiss Franc", category: "Cross" },
  { symbol: "EURAUD", baseCurrency: "EUR", quoteCurrency: "AUD", name: "Euro/Australian Dollar", category: "Cross" },
  { symbol: "USDINR", baseCurrency: "USD", quoteCurrency: "INR", name: "US Dollar/Indian Rupee", category: "Emerging" },
  { symbol: "EURINR", baseCurrency: "EUR", quoteCurrency: "INR", name: "Euro/Indian Rupee", category: "Emerging" },
  { symbol: "GBPINR", baseCurrency: "GBP", quoteCurrency: "INR", name: "British Pound/Indian Rupee", category: "Emerging" },
];

export function useForexData() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchForexQuote = useCallback(async (symbol: string): Promise<ForexQuote | null> => {
    if (!symbol) return null;

    setLoading(true);
    setError(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const { data, error } = await supabase.functions.invoke('market-data', {
        body: { 
          action: "quote", 
          symbols: [symbol] 
        },
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });

      if (error) {
        console.error('Forex quote error:', error);
        throw new Error(error.message);
      }

      // Convert stock quote to forex quote format
      if (data.quote) {
        return {
          symbol: data.quote.symbol,
          price: data.quote.price,
          change: data.quote.change,
          changePercent: data.quote.changePercent,
          high: data.quote.high,
          low: data.quote.low,
          open: data.quote.open,
          previousClose: data.quote.previousClose,
          timestamp: data.quote.timestamp,
        };
      }

      return null;
    } catch (err: any) {
      console.error(`Error fetching forex quote for ${symbol}:`, err);
      setError(err.message || "Failed to fetch forex quote");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchBatchForexQuotes = useCallback(async (symbols: string[]): Promise<ForexQuote[]> => {
    if (!symbols || symbols.length === 0) return [];

    setLoading(true);
    setError(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const { data, error } = await supabase.functions.invoke('market-data', {
        body: { 
          action: "batch", 
          symbols 
        },
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });

      if (error) {
        console.error('Batch forex quotes error:', error);
        throw new Error(error.message);
      }

      // Convert stock quotes to forex quotes format
      if (data.quotes) {
        return data.quotes.map((quote: any) => ({
          symbol: quote.symbol,
          price: quote.price,
          change: quote.change,
          changePercent: quote.changePercent,
          high: quote.high,
          low: quote.low,
          open: quote.open,
          previousClose: quote.previousClose,
          timestamp: quote.timestamp,
        }));
      }

      return [];
    } catch (err: any) {
      console.error("Error fetching batch forex quotes:", err);
      setError(err.message || "Failed to fetch batch forex quotes");
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const searchForexPairs = useCallback(async (query: string): Promise<ForexPair[]> => {
    if (!query || query.length < 1) return [];

    const filtered = FOREX_PAIRS.filter(pair => 
      pair.symbol.toLowerCase().includes(query.toLowerCase()) ||
      pair.name.toLowerCase().includes(query.toLowerCase()) ||
      pair.baseCurrency.toLowerCase().includes(query.toLowerCase()) ||
      pair.quoteCurrency.toLowerCase().includes(query.toLowerCase())
    );

    return filtered.slice(0, 10);
  }, []);

  const getForexPairInfo = useCallback((symbol: string): ForexPair | null => {
    return FOREX_PAIRS.find(pair => pair.symbol === symbol) || null;
  }, []);

  return {
    fetchForexQuote,
    fetchBatchForexQuotes,
    searchForexPairs,
    getForexPairInfo,
    loading,
    error,
    FOREX_PAIRS,
  };
}
