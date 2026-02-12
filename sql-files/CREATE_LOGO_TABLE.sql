-- Run this directly in Supabase SQL Editor
-- This creates the logo table with proper structure and sample data

-- Create the logo table
CREATE TABLE public.logo (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "Symbol" text NOT NULL,
  company_name text,
  domain text,
  "LogoURL" text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
) TABLESPACE pg_default;

-- Add indexes for better performance
CREATE INDEX idx_logo_symbol ON public.logo("Symbol");
CREATE INDEX idx_logo_company_name ON public.logo(company_name);

-- Enable Row Level Security
ALTER TABLE public.logo ENABLE ROW LEVEL SECURITY;

-- Add RLS policies
CREATE POLICY "Logo table is viewable by authenticated users" ON public.logo
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Service role can manage logo table" ON public.logo
  FOR ALL USING (auth.role() = 'service_role');

