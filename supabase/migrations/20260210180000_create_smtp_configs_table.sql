-- Create SMTP configurations table
CREATE TABLE IF NOT EXISTS smtp_configs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  smtp_host TEXT NOT NULL,
  smtp_port INTEGER NOT NULL,
  smtp_username TEXT NOT NULL,
  smtp_password TEXT NOT NULL, -- In production, this should be encrypted
  smtp_from_email TEXT NOT NULL,
  smtp_use_tls BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add RLS (Row Level Security)
ALTER TABLE smtp_configs ENABLE ROW LEVEL SECURITY;

-- Create policy to allow users to manage their own SMTP configs
CREATE POLICY "Users can manage their own SMTP configurations" ON smtp_configs
  FOR ALL USING (auth.uid() = user_id);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_smtp_configs_user_id ON smtp_configs(user_id);

-- Add updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_smtp_configs_updated_at 
  BEFORE UPDATE ON smtp_configs 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
