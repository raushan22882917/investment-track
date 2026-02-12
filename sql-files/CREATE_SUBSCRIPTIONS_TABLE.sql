-- Create subscriptions table
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'basic'::TEXT,
  product_id TEXT NULL,
  entitlement_id TEXT NULL DEFAULT 'pro'::TEXT,
  expiration_date TIMESTAMP WITH TIME ZONE NULL,
  original_purchase_date TIMESTAMP WITH TIME ZONE NULL,
  store TEXT NULL,
  is_trial BOOLEAN NULL DEFAULT FALSE,
  will_renew BOOLEAN NULL DEFAULT TRUE,
  price NUMERIC(10, 2) NULL,
  currency TEXT NULL DEFAULT 'USD'::TEXT,
  billing_period TEXT NULL,
  price_per_period NUMERIC(10, 2) NULL,
  latest_purchase_info JSONB NULL,
  management_url TEXT NULL,
  created_at TIMESTAMP WITH TIME ZONE NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NULL DEFAULT NOW(),
  CONSTRAINT subscriptions_pkey PRIMARY KEY (id),
  CONSTRAINT subscriptions_user_id_key UNIQUE (user_id),
  CONSTRAINT subscriptions_user_id_fkey FOREIGN KEY (user_id) 
    REFERENCES auth.users (id) ON DELETE CASCADE
) TABLESPACE pg_default;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id 
  ON public.subscriptions USING btree (user_id) TABLESPACE pg_default;

CREATE INDEX IF NOT EXISTS idx_subscriptions_status 
  ON public.subscriptions USING btree (status) TABLESPACE pg_default;

CREATE INDEX IF NOT EXISTS idx_subscriptions_expiration 
  ON public.subscriptions USING btree (expiration_date) TABLESPACE pg_default;

-- Create trigger function for updated_at if it doesn't exist
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
DROP TRIGGER IF EXISTS update_subscriptions_updated_at ON public.subscriptions;
CREATE TRIGGER update_subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Enable Row Level Security
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Users can read their own subscription
CREATE POLICY "Users can view their own subscription"
  ON public.subscriptions
  FOR SELECT
  USING (auth.uid() = user_id);

-- Users can insert their own subscription (handled by app)
CREATE POLICY "Users can insert their own subscription"
  ON public.subscriptions
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own subscription
CREATE POLICY "Users can update their own subscription"
  ON public.subscriptions
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
