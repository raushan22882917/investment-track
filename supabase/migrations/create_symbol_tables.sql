-- Create tables for storing stock, forex, and crypto symbols
-- Run this in Supabase SQL Editor

-- 1. Stocks and ETFs Table
CREATE TABLE IF NOT EXISTS public.stock_symbols (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  symbol text NOT NULL,
  description text,
  display_symbol text,
  type text,
  currency text,
  figi text,
  share_class_figi text,
  mic text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT stock_symbols_pkey PRIMARY KEY (id),
  CONSTRAINT stock_symbols_symbol_unique UNIQUE (symbol)
);

-- Index for faster searches
CREATE INDEX IF NOT EXISTS idx_stock_symbols_symbol ON public.stock_symbols(symbol);
CREATE INDEX IF NOT EXISTS idx_stock_symbols_type ON public.stock_symbols(type);
CREATE INDEX IF NOT EXISTS idx_stock_symbols_description ON public.stock_symbols USING gin(to_tsvector('english', description));

-- 2. Forex Pairs Table
CREATE TABLE IF NOT EXISTS public.forex_symbols (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  symbol text NOT NULL,
  description text,
  display_symbol text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT forex_symbols_pkey PRIMARY KEY (id),
  CONSTRAINT forex_symbols_symbol_unique UNIQUE (symbol)
);

-- Index for faster searches
CREATE INDEX IF NOT EXISTS idx_forex_symbols_symbol ON public.forex_symbols(symbol);
CREATE INDEX IF NOT EXISTS idx_forex_symbols_display ON public.forex_symbols(display_symbol);

-- 3. Crypto Symbols Table
CREATE TABLE IF NOT EXISTS public.crypto_symbols (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  symbol text NOT NULL,
  description text,
  display_symbol text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT crypto_symbols_pkey PRIMARY KEY (id),
  CONSTRAINT crypto_symbols_symbol_unique UNIQUE (symbol)
);

-- Index for faster searches
CREATE INDEX IF NOT EXISTS idx_crypto_symbols_symbol ON public.crypto_symbols(symbol);
CREATE INDEX IF NOT EXISTS idx_crypto_symbols_display ON public.crypto_symbols(display_symbol);

-- Disable Row Level Security for easier data management
-- These are reference tables that don't need user-level security
ALTER TABLE public.stock_symbols DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.forex_symbols DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.crypto_symbols DISABLE ROW LEVEL SECURITY;

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION handle_symbol_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER handle_stock_symbols_updated_at
  BEFORE UPDATE ON public.stock_symbols
  FOR EACH ROW
  EXECUTE FUNCTION handle_symbol_updated_at();

CREATE TRIGGER handle_forex_symbols_updated_at
  BEFORE UPDATE ON public.forex_symbols
  FOR EACH ROW
  EXECUTE FUNCTION handle_symbol_updated_at();

CREATE TRIGGER handle_crypto_symbols_updated_at
  BEFORE UPDATE ON public.crypto_symbols
  FOR EACH ROW
  EXECUTE FUNCTION handle_symbol_updated_at();

-- Add comments for documentation
COMMENT ON TABLE public.stock_symbols IS 'US stocks and ETFs from Finnhub API';
COMMENT ON TABLE public.forex_symbols IS 'Forex currency pairs from Finnhub API';
COMMENT ON TABLE public.crypto_symbols IS 'Cryptocurrency pairs from Finnhub API';
