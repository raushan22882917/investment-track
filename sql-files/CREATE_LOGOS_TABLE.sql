-- Run this directly in Supabase SQL Editor: https://supabase.com/dashboard/project/igfydrzimfbaxurfowhc/sql

-- Create logos table for storing company logos
CREATE TABLE IF NOT EXISTS public.logos (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "Symbol" text NOT NULL,
  company_name text,
  domain text,
  "LogoURL" text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_logos_symbol ON public.logos("Symbol");
CREATE INDEX IF NOT EXISTS idx_logos_company_name ON public.logos(company_name);

-- Enable RLS
ALTER TABLE public.logos ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Logos are viewable by authenticated users" ON public.logos;
DROP POLICY IF EXISTS "Service role can manage logos" ON public.logos;

-- Add RLS policies
CREATE POLICY "Logos are viewable by authenticated users" ON public.logos
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Service role can manage logos" ON public.logos
  FOR ALL USING (auth.role() = 'service_role');

-- Insert sample logo data
INSERT INTO public.logos ("Symbol", company_name, domain, "LogoURL") VALUES
('AAPL', 'Apple Inc.', 'apple.com', 'https://logo.clearbit.com/apple.com'),
('GOOGL', 'Alphabet Inc.', 'google.com', 'https://logo.clearbit.com/google.com'),
('MSFT', 'Microsoft Corporation', 'microsoft.com', 'https://logo.clearbit.com/microsoft.com'),
('AMZN', 'Amazon.com Inc.', 'amazon.com', 'https://logo.clearbit.com/amazon.com'),
('TSLA', 'Tesla Inc.', 'tesla.com', 'https://logo.clearbit.com/tesla.com'),
('META', 'Meta Platforms Inc.', 'meta.com', 'https://logo.clearbit.com/meta.com'),
('NVDA', 'NVIDIA Corporation', 'nvidia.com', 'https://logo.clearbit.com/nvidia.com'),
('JPM', 'JPMorgan Chase & Co.', 'jpmorgan.com', 'https://logo.clearbit.com/jpmorgan.com'),
('V', 'Visa Inc.', 'visa.com', 'https://logo.clearbit.com/visa.com'),
('JNJ', 'Johnson & Johnson', 'jnj.com', 'https://logo.clearbit.com/jnj.com'),
('WMT', 'Walmart Inc.', 'walmart.com', 'https://logo.clearbit.com/walmart.com'),
('PG', 'Procter & Gamble Co.', 'pg.com', 'https://logo.clearbit.com/pg.com'),
('MA', 'Mastercard Inc.', 'mastercard.com', 'https://logo.clearbit.com/mastercard.com'),
('UNH', 'UnitedHealth Group Inc.', 'uhg.com', 'https://logo.clearbit.com/uhg.com'),
('HD', 'Home Depot Inc.', 'homedepot.com', 'https://logo.clearbit.com/homedepot.com'),
('BAC', 'Bank of America Corp.', 'bankofamerica.com', 'https://logo.clearbit.com/bankofamerica.com'),
('XOM', 'Exxon Mobil Corp.', 'exxonmobil.com', 'https://logo.clearbit.com/exxonmobil.com'),
('CVX', 'Chevron Corp.', 'chevron.com', 'https://logo.clearbit.com/chevron.com'),
('CSCO', 'Cisco Systems Inc.', 'cisco.com', 'https://logo.clearbit.com/cisco.com'),
('VZ', 'Verizon Communications Inc.', 'verizon.com', 'https://logo.clearbit.com/verizon.com'),
('ADBE', 'Adobe Inc.', 'adobe.com', 'https://logo.clearbit.com/adobe.com'),
('CRM', 'Salesforce Inc.', 'salesforce.com', 'https://logo.clearbit.com/salesforce.com'),
('NFLX', 'Netflix Inc.', 'netflix.com', 'https://logo.clearbit.com/netflix.com'),
('PYPL', 'PayPal Holdings Inc.', 'paypal.com', 'https://logo.clearbit.com/paypal.com'),
('INTC', 'Intel Corp.', 'intel.com', 'https://logo.clearbit.com/intel.com'),
('COST', 'Costco Wholesale Corp.', 'costco.com', 'https://logo.clearbit.com/costco.com'),
('KO', 'Coca-Cola Co.', 'coca-cola.com', 'https://logo.clearbit.com/coca-cola.com'),
('PEP', 'PepsiCo Inc.', 'pepsico.com', 'https://logo.clearbit.com/pepsico.com'),
('T', 'AT&T Inc.', 'att.com', 'https://logo.clearbit.com/att.com')
ON CONFLICT ("Symbol") DO UPDATE SET
  company_name = EXCLUDED.company_name,
  domain = EXCLUDED.domain,
  "LogoURL" = EXCLUDED."LogoURL",
  updated_at = now();

-- Verify the data was inserted
SELECT COUNT(*) as total_logos FROM public.logos;

-- Show sample data
SELECT "Symbol", company_name, "LogoURL" FROM public.logos ORDER BY "Symbol" LIMIT 5;
