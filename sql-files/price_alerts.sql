-- Price Alerts Table
-- Stores user-defined price alerts for assets

CREATE TABLE IF NOT EXISTS price_alerts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  asset_id UUID REFERENCES assets(id) ON DELETE CASCADE,
  asset_ticker VARCHAR(20) NOT NULL,
  asset_name VARCHAR(255) NOT NULL,
  target_price DECIMAL(15,4) NOT NULL,
  current_price DECIMAL(15,4) DEFAULT 0,
  is_above_target BOOLEAN DEFAULT true,
  is_active BOOLEAN DEFAULT true,
  triggered_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(user_id, asset_id, target_price, is_above_target)
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_price_alerts_user_id ON price_alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_price_alerts_asset_ticker ON price_alerts(asset_ticker);
CREATE INDEX IF NOT EXISTS idx_price_alerts_active ON price_alerts(is_active, is_above_target);
CREATE INDEX IF NOT EXISTS idx_price_alerts_triggered ON price_alerts(triggered_at);

-- RLS Policies
ALTER TABLE price_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own price alerts" ON price_alerts
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own price alerts" ON price_alerts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own price alerts" ON price_alerts
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own price alerts" ON price_alerts
  FOR DELETE USING (auth.uid() = user_id);

-- Function for automatic timestamp updates
CREATE OR REPLACE FUNCTION update_price_alerts_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger for updated_at
CREATE TRIGGER update_price_alerts_updated_at 
  BEFORE UPDATE ON price_alerts 
  FOR EACH ROW EXECUTE FUNCTION update_price_alerts_updated_at();

-- Function to check and trigger price alerts
CREATE OR REPLACE FUNCTION check_price_alerts()
RETURNS TRIGGER AS $$
DECLARE
    alert_record RECORD;
BEGIN
    -- Get all active price alerts for this asset
    FOR alert_record IN 
        SELECT * FROM price_alerts 
        WHERE asset_ticker = NEW.ticker 
        AND is_active = true
        AND user_id = NEW.user_id
    LOOP
        -- Check if alert condition is met
        IF alert_record.is_above_target AND NEW.price >= alert_record.target_price THEN
            -- Alert triggered - price crossed above target
            UPDATE price_alerts 
            SET 
                current_price = NEW.price,
                triggered_at = NOW(),
                is_above_target = false
            WHERE id = alert_record.id;
            
            -- Insert into alert history
            INSERT INTO alert_history (
                user_id, 
                alert_type, 
                severity, 
                title, 
                message, 
                data,
                read, 
                dismissed
            ) VALUES (
                alert_record.user_id,
                'price_alert',
                'medium',
                'Price Alert: ' || alert_record.asset_name,
                alert_record.asset_name || ' reached your target price of $' || alert_record.target_price || '. Current price: $' || NEW.price,
                json_build_object(
                    'asset_name', alert_record.asset_name,
                    'target_price', alert_record.target_price,
                    'current_price', NEW.price,
                    'is_above_target', true
                ),
                false,
                false
            );
            
        ELSIF NOT alert_record.is_above_target AND NEW.price <= alert_record.target_price THEN
            -- Alert triggered - price crossed below target
            UPDATE price_alerts 
            SET 
                current_price = NEW.price,
                triggered_at = NOW(),
                is_above_target = true
            WHERE id = alert_record.id;
            
            -- Insert into alert history
            INSERT INTO alert_history (
                user_id, 
                alert_type, 
                severity, 
                title, 
                message, 
                data,
                read, 
                dismissed
            ) VALUES (
                alert_record.user_id,
                'price_alert',
                'medium',
                'Price Alert: ' || alert_record.asset_name,
                alert_record.asset_name || ' dropped below your target price of $' || alert_record.target_price || '. Current price: $' || NEW.price,
                json_build_object(
                    'asset_name', alert_record.asset_name,
                    'target_price', alert_record.target_price,
                    'current_price', NEW.price,
                    'is_above_target', false
                ),
                false,
                false
            );
        END IF;
    END LOOP;
    
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Note: This trigger would be added to the assets table when price updates occur
-- CREATE TRIGGER check_price_alerts_trigger
--   AFTER UPDATE OF current_value ON assets
--   FOR EACH ROW EXECUTE FUNCTION check_price_alerts();
