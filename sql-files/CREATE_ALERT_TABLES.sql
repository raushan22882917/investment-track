-- Note: The main 'alerts' table already exists with this schema:
-- - id, user_id, asset_id, alert_type, title, message
-- - due_date, reminder_date, days_before
-- - is_active, is_recurring, recurrence_pattern
-- - notification_id, target_price, alert_condition
-- - last_triggered_at, created_at, updated_at

-- Add missing alert types to the existing alerts table constraint
ALTER TABLE alerts DROP CONSTRAINT IF EXISTS alerts_alert_type_check;
ALTER TABLE alerts ADD CONSTRAINT alerts_alert_type_check CHECK (
  alert_type = ANY (ARRAY[
    'payment_reminder'::text,
    'maturity_reminder'::text,
    'price_alert'::text,
    'dividend_reminder'::text,
    'custom_reminder'::text,
    'sip_reminder'::text,
    'emi_reminder'::text,
    'rent_reminder'::text,
    'property_tax_reminder'::text,
    'premium_reminder'::text,
    'valuation_reminder'::text,
    'rebalancing_reminder'::text
  ])
);

-- Alert Preferences Table (for user customization)
CREATE TABLE IF NOT EXISTS alert_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  alert_type TEXT NOT NULL,
  enabled BOOLEAN DEFAULT true,
  delivery_channels TEXT[] DEFAULT ARRAY['in_app'],
  frequency TEXT DEFAULT 'immediate', -- 'immediate', 'daily', 'weekly', 'monthly'
  quiet_hours_start TIME,
  quiet_hours_end TIME,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, alert_type)
);

-- Alert History Table (for read/dismissed tracking)
CREATE TABLE IF NOT EXISTS alert_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  alert_id UUID REFERENCES alerts(id) ON DELETE CASCADE,
  alert_type TEXT NOT NULL,
  severity TEXT NOT NULL, -- 'high', 'medium', 'low'
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  data JSONB,
  read BOOLEAN DEFAULT false,
  dismissed BOOLEAN DEFAULT false,
  snoozed_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  read_at TIMESTAMPTZ,
  dismissed_at TIMESTAMPTZ
);

-- Price Targets Table
CREATE TABLE IF NOT EXISTS price_targets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  asset_id UUID REFERENCES assets(id) ON DELETE CASCADE,
  ticker TEXT NOT NULL,
  target_price DECIMAL NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('above', 'below')),
  active BOOLEAN DEFAULT true,
  triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Price Targets Table (extends alerts table functionality)
CREATE TABLE IF NOT EXISTS price_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  asset_id UUID REFERENCES assets(id) ON DELETE CASCADE,
  alert_id UUID REFERENCES alerts(id) ON DELETE CASCADE,
  ticker TEXT NOT NULL,
  target_price DECIMAL NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('above', 'below')),
  active BOOLEAN DEFAULT true,
  triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Dividend Tracking Table
CREATE TABLE IF NOT EXISTS dividend_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  asset_id UUID REFERENCES assets(id) ON DELETE CASCADE,
  ticker TEXT NOT NULL,
  ex_dividend_date DATE,
  payment_date DATE,
  dividend_amount DECIMAL,
  currency TEXT DEFAULT 'USD',
  notified BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Rebalancing Targets Table
CREATE TABLE IF NOT EXISTS rebalancing_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  asset_class TEXT NOT NULL,
  target_percentage DECIMAL NOT NULL,
  tolerance_percentage DECIMAL DEFAULT 10,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, asset_class)
);

-- Risk Alerts Table (for automated risk-based alerts)
CREATE TABLE IF NOT EXISTS risk_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  alert_type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('high', 'medium', 'low')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  risk_score DECIMAL,
  threshold_value DECIMAL,
  current_value DECIMAL,
  data JSONB,
  active BOOLEAN DEFAULT true,
  acknowledged BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  acknowledged_at TIMESTAMPTZ,
  UNIQUE(user_id, alert_type)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_alert_preferences_user_id ON alert_preferences(user_id);
CREATE INDEX IF NOT EXISTS idx_alert_history_user_id ON alert_history(user_id);
CREATE INDEX IF NOT EXISTS idx_alert_history_created_at ON alert_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_alert_history_read ON alert_history(user_id, read) WHERE read = false;
CREATE INDEX IF NOT EXISTS idx_price_targets_user_id ON price_targets(user_id);
CREATE INDEX IF NOT EXISTS idx_price_targets_active ON price_targets(active) WHERE active = true;
CREATE INDEX IF NOT EXISTS idx_dividend_tracking_user_id ON dividend_tracking(user_id);
CREATE INDEX IF NOT EXISTS idx_rebalancing_targets_user_id ON rebalancing_targets(user_id);
CREATE INDEX IF NOT EXISTS idx_risk_alerts_user_id ON risk_alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_risk_alerts_active ON risk_alerts(active) WHERE active = true;

-- Enable Row Level Security
ALTER TABLE alert_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE alert_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE dividend_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE rebalancing_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE risk_alerts ENABLE ROW LEVEL SECURITY;

-- RLS Policies for alert_preferences
CREATE POLICY "Users can view their own alert preferences"
  ON alert_preferences FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own alert preferences"
  ON alert_preferences FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own alert preferences"
  ON alert_preferences FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own alert preferences"
  ON alert_preferences FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for alert_history
CREATE POLICY "Users can view their own alert history"
  ON alert_history FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own alert history"
  ON alert_history FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own alert history"
  ON alert_history FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own alert history"
  ON alert_history FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for price_targets
CREATE POLICY "Users can view their own price targets"
  ON price_targets FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own price targets"
  ON price_targets FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own price targets"
  ON price_targets FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own price targets"
  ON price_targets FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for dividend_tracking
CREATE POLICY "Users can view their own dividend tracking"
  ON dividend_tracking FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own dividend tracking"
  ON dividend_tracking FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own dividend tracking"
  ON dividend_tracking FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own dividend tracking"
  ON dividend_tracking FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for rebalancing_targets
CREATE POLICY "Users can view their own rebalancing targets"
  ON rebalancing_targets FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own rebalancing targets"
  ON rebalancing_targets FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own rebalancing targets"
  ON rebalancing_targets FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own rebalancing targets"
  ON rebalancing_targets FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for risk_alerts
CREATE POLICY "Users can view their own risk alerts"
  ON risk_alerts FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own risk alerts"
  ON risk_alerts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own risk alerts"
  ON risk_alerts FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own risk alerts"
  ON risk_alerts FOR DELETE
  USING (auth.uid() = user_id);

-- Function to update updated_at timestamp (if not exists)
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function for the existing alerts table trigger
CREATE OR REPLACE FUNCTION update_alerts_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_alert_preferences_updated_at
  BEFORE UPDATE ON alert_preferences
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_price_targets_updated_at
  BEFORE UPDATE ON price_targets
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_rebalancing_targets_updated_at
  BEFORE UPDATE ON rebalancing_targets
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Insert default alert preferences for existing users
INSERT INTO alert_preferences (user_id, alert_type, enabled)
SELECT DISTINCT user_id, alert_type, true
FROM (
  SELECT DISTINCT user_id FROM assets
  UNION
  SELECT DISTINCT user_id FROM real_estate_assets
  UNION
  SELECT DISTINCT user_id FROM mutual_fund_assets
) users
CROSS JOIN (
  VALUES 
    ('price_target'),
    ('high_risk'),
    ('concentration'),
    ('diversification'),
    ('volatility'),
    ('liquidity'),
    ('rent_due'),
    ('property_tax'),
    ('loan_emi'),
    ('sip_due'),
    ('maturity'),
    ('interest_payout'),
    ('emi_receipt'),
    ('premium_due'),
    ('policy_maturity'),
    ('valuation_update')
) AS alert_types(alert_type)
ON CONFLICT (user_id, alert_type) DO NOTHING;
