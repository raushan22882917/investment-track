-- Gold Prices Table Policies and Functions
-- Run this in Supabase SQL Editor (table already exists)

-- RLS: Anyone can read gold prices
ALTER TABLE public.gold_prices ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Anyone can view gold prices" ON public.gold_prices;
DROP POLICY IF EXISTS "Service role can insert gold prices" ON public.gold_prices;

-- Create policies
CREATE POLICY "Anyone can view gold prices" ON public.gold_prices
  FOR SELECT USING (true);

CREATE POLICY "Service role can insert gold prices" ON public.gold_prices
  FOR INSERT WITH CHECK (auth.role() = 'service_role');

-- Function to get latest gold price
CREATE OR REPLACE FUNCTION get_latest_gold_price()
RETURNS TABLE (
  price_usd NUMERIC,
  change_usd NUMERIC,
  change_percent NUMERIC,
  fetched_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    gp.price_usd,
    gp.change_usd,
    gp.change_percent,
    gp.fetched_at
  FROM public.gold_prices gp
  ORDER BY gp.fetched_at DESC
  LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add comment
COMMENT ON TABLE public.gold_prices IS 'Real-time gold prices scraped from APMEX';
