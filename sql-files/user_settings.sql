-- User Settings Table
-- Stores user preferences and configuration

CREATE TABLE IF NOT EXISTS user_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  
  -- Notification preferences
  notification_settings JSONB DEFAULT '{}',
  
  -- Background sync settings
  background_settings JSONB DEFAULT '{
    "priceUpdateInterval": 5,
    "digestSchedule": "0 9 * * *",
    "enableBackgroundSync": true
  }',
  
  -- UI preferences
  ui_settings JSONB DEFAULT '{}',
  
  -- Alert preferences
  alert_preferences JSONB DEFAULT '{}',
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_settings_user_id ON user_settings(user_id);

-- RLS Policies
ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own settings" ON user_settings
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own settings" ON user_settings
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own settings" ON user_settings
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own settings" ON user_settings
  FOR DELETE USING (auth.uid() = user_id);

-- Function for automatic timestamp updates
CREATE OR REPLACE FUNCTION update_user_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger for updated_at
CREATE TRIGGER update_user_settings_updated_at 
  BEFORE UPDATE ON user_settings 
  FOR EACH ROW EXECUTE FUNCTION update_user_settings_updated_at();

-- Insert default settings for new users
CREATE OR REPLACE FUNCTION create_default_user_settings()
RETURNS TRIGGER AS $$
BEGIN
  -- Insert default settings for new user
  INSERT INTO user_settings (
    user_id,
    notification_settings,
    background_settings,
    ui_settings,
    alert_preferences
  ) VALUES (
    NEW.id,
    jsonb_build_object(
      'push_enabled', true,
      'email_enabled', true,
      'sms_enabled', false,
      'price_alerts', true,
      'risk_alerts', true,
      'digest_alerts', true
    ),
    jsonb_build_object(
      'priceUpdateInterval', 5,
      'digestSchedule', '0 9 * * *',
      'enableBackgroundSync', true
    ),
    jsonb_build_object(
      'theme', 'light',
      'language', 'en',
      'currency', 'USD',
      'dateFormat', 'MM/DD/YYYY'
    ),
    jsonb_build_object(
      'price_alerts', 'email',
      'portfolio_digest', 'both',
      'reminders', 'both',
      'risk_alerts', 'both'
    )
  ) ON CONFLICT (user_id) DO NOTHING;
  
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to create default settings when user signs up
CREATE TRIGGER on_auth_user_created_settings
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION create_default_user_settings();
