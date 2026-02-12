-- Non-Listed Assets Tables
-- Run this in Supabase SQL Editor

-- 1. Real Estate Assets
CREATE TABLE IF NOT EXISTS public.real_estate_assets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  property_name TEXT NOT NULL,
  purchase_price NUMERIC NOT NULL DEFAULT 0,
  purchase_date DATE,
  city TEXT,
  country TEXT,
  property_type TEXT DEFAULT 'residential',
  ownership_percent NUMERIC DEFAULT 100,
  current_estimated_value NUMERIC,
  expected_annual_appreciation NUMERIC DEFAULT 0,
  monthly_rent NUMERIC DEFAULT 0,
  monthly_expenses NUMERIC DEFAULT 0,
  loan_emi NUMERIC DEFAULT 0,
  rent_due_day INTEGER DEFAULT 1,
  property_tax_due_date DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.real_estate_assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own real estate" ON public.real_estate_assets 
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 2. Mutual Fund Assets
CREATE TABLE IF NOT EXISTS public.mutual_fund_assets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  fund_name TEXT NOT NULL,
  fund_category TEXT DEFAULT 'equity',
  investment_type TEXT DEFAULT 'lumpsum',
  invested_amount NUMERIC NOT NULL DEFAULT 0,
  units_held NUMERIC DEFAULT 0,
  purchase_date DATE,
  latest_nav NUMERIC DEFAULT 0,
  sip_date INTEGER,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.mutual_fund_assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own mutual funds" ON public.mutual_fund_assets 
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 3. Fixed Income Assets (FD/Bonds/PPF)
CREATE TABLE IF NOT EXISTS public.fixed_income_details (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  instrument_name TEXT NOT NULL,
  instrument_type TEXT DEFAULT 'fd',
  principal_amount NUMERIC NOT NULL DEFAULT 0,
  interest_rate NUMERIC DEFAULT 0,
  compounding_frequency TEXT DEFAULT 'quarterly',
  start_date DATE,
  maturity_date DATE,
  payout_type TEXT DEFAULT 'cumulative',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.fixed_income_details ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own fixed income" ON public.fixed_income_details 
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 4. P2P Lending
CREATE TABLE IF NOT EXISTS public.p2p_lending_assets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform_name TEXT NOT NULL,
  borrower_id TEXT,
  principal NUMERIC NOT NULL DEFAULT 0,
  interest_rate NUMERIC DEFAULT 0,
  loan_tenure_months INTEGER DEFAULT 12,
  emi_amount NUMERIC DEFAULT 0,
  start_date DATE,
  default_probability NUMERIC DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.p2p_lending_assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own p2p lending" ON public.p2p_lending_assets 
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 5. Startup / Angel Investments
CREATE TABLE IF NOT EXISTS public.startup_investments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  startup_name TEXT NOT NULL,
  investment_round TEXT,
  invested_amount NUMERIC NOT NULL DEFAULT 0,
  investment_date DATE,
  equity_percent NUMERIC DEFAULT 0,
  current_valuation NUMERIC,
  expected_exit_year INTEGER,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.startup_investments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own startup investments" ON public.startup_investments 
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 6. Alternative Investments
CREATE TABLE IF NOT EXISTS public.alternative_investments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  asset_name TEXT NOT NULL,
  category TEXT DEFAULT 'art',
  purchase_price NUMERIC NOT NULL DEFAULT 0,
  purchase_date DATE,
  estimated_current_value NUMERIC,
  expected_appreciation NUMERIC DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.alternative_investments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own alternatives" ON public.alternative_investments 
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 7. Insurance / ULIP / Endowment
CREATE TABLE IF NOT EXISTS public.insurance_assets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  policy_name TEXT NOT NULL,
  premium_amount NUMERIC NOT NULL DEFAULT 0,
  premium_frequency TEXT DEFAULT 'yearly',
  policy_term_years INTEGER DEFAULT 10,
  sum_assured NUMERIC DEFAULT 0,
  expected_return_percent NUMERIC DEFAULT 0,
  start_date DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.insurance_assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own insurance" ON public.insurance_assets 
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Create triggers for updated_at
CREATE OR REPLACE FUNCTION handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER handle_real_estate_updated_at
  BEFORE UPDATE ON public.real_estate_assets
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER handle_mutual_fund_updated_at
  BEFORE UPDATE ON public.mutual_fund_assets
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER handle_fixed_income_updated_at
  BEFORE UPDATE ON public.fixed_income_details
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER handle_p2p_lending_updated_at
  BEFORE UPDATE ON public.p2p_lending_assets
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER handle_startup_investments_updated_at
  BEFORE UPDATE ON public.startup_investments
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER handle_alternative_investments_updated_at
  BEFORE UPDATE ON public.alternative_investments
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER handle_insurance_updated_at
  BEFORE UPDATE ON public.insurance_assets
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();
