-- Create logos table for storing company logos
CREATE TABLE public.logos (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "Symbol" text NOT NULL,
  company_name text,
  domain text,
  "LogoURL" text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Add indexes for better performance
CREATE INDEX idx_logos_symbol ON public.logos("Symbol");
CREATE INDEX idx_logos_company_name ON public.logos(company_name);

-- Add RLS policies
ALTER TABLE public.logos ENABLE ROW LEVEL SECURITY;

-- Allow read access to all authenticated users
CREATE POLICY "Logos are viewable by authenticated users" ON public.logos
  FOR SELECT USING (auth.role() = 'authenticated');

-- Allow insert/update to service role only
CREATE POLICY "Service role can manage logos" ON public.logos
  FOR ALL USING (auth.role() = 'service_role');

-- Add comments
COMMENT ON TABLE public.logos IS 'Company logos and ticker symbol mappings';
COMMENT ON COLUMN public.logos."Symbol" IS 'Stock ticker symbol (e.g., AAPL, GOOGL)';
COMMENT ON COLUMN public.logos."LogoURL" IS 'URL to company logo image';
