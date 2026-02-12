-- Create asset_images table to store company logos and metadata
CREATE TABLE IF NOT EXISTS public.asset_images (
  id uuid not null default gen_random_uuid (),
  symbol text not null,
  name text not null,
  logo_url text not null,
  favicon_url text null,
  updated_at timestamp with time zone not null default now(),
  created_at timestamp with time zone not null default now(),
  constraint asset_images_pkey primary key (id)
) TABLESPACE pg_default;

-- Create unique index on symbol to prevent duplicates
CREATE UNIQUE INDEX IF NOT EXISTS idx_asset_images_symbol ON public.asset_images USING btree (symbol);

-- Create index on updated_at for efficient querying
CREATE INDEX IF NOT EXISTS idx_asset_images_updated_at ON public.asset_images USING btree (updated_at desc);

-- Enable Row Level Security
ALTER TABLE public.asset_images ENABLE ROW LEVEL SECURITY;

-- Create policy for read access (all authenticated users can read)
CREATE POLICY "Users can view asset images" ON public.asset_images FOR SELECT USING (auth.role() = 'authenticated');

-- Create policy for insert/update (all authenticated users can manage)
CREATE POLICY "Users can manage asset images" ON public.asset_images FOR ALL USING (auth.role() = 'authenticated');

-- Add comments
COMMENT ON TABLE public.asset_images IS 'Stores company logos and metadata fetched from Finnhub API';
COMMENT ON COLUMN public.asset_images.symbol IS 'Stock/crypto symbol (uppercase)';
COMMENT ON COLUMN public.asset_images.name IS 'Company or asset name';
COMMENT ON COLUMN public.asset_images.logo_url IS 'Direct URL to company logo image';
COMMENT ON COLUMN public.asset_images.updated_at IS 'Last time this record was updated';
