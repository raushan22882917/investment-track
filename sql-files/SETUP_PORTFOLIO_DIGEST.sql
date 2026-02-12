-- ═══════════════════════════════════════════════════════════
-- PORTFOLIO DIGEST SETUP
-- This sets up automatic 12-hour portfolio summary alerts
-- ═══════════════════════════════════════════════════════════

-- 1. Add portfolio_digest to alert preferences for all users
INSERT INTO alert_preferences (user_id, alert_type, enabled, frequency, delivery_channels)
SELECT DISTINCT 
  user_id, 
  'portfolio_digest' as alert_type,
  true as enabled,
  'twice_daily' as frequency,
  ARRAY['in_app', 'push'] as delivery_channels
FROM assets
ON CONFLICT (user_id, alert_type) 
DO UPDATE SET 
  enabled = true,
  frequency = 'twice_daily',
  delivery_channels = ARRAY['in_app', 'push'];

-- 2. Enable pg_cron extension (if not already enabled)
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- 3. Schedule portfolio digest to run every 12 hours (8 AM and 8 PM)
-- Morning digest at 8:00 AM
SELECT cron.schedule(
  'portfolio-digest-morning',
  '0 8 * * *',  -- Every day at 8:00 AM
  $$
  SELECT net.http_post(
    url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/portfolio-digest',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer YOUR_SERVICE_ROLE_KEY'
    ),
    body := jsonb_build_object()
  );
  $$
);

-- Evening digest at 8:00 PM
SELECT cron.schedule(
  'portfolio-digest-evening',
  '0 20 * * *',  -- Every day at 8:00 PM
  $$
  SELECT net.http_post(
    url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/portfolio-digest',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer YOUR_SERVICE_ROLE_KEY'
    ),
    body := jsonb_build_object()
  );
  $$
);

-- 4. Create a table to track digest history (optional but recommended)
CREATE TABLE IF NOT EXISTS portfolio_digest_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  total_worth DECIMAL NOT NULL,
  day_change DECIMAL,
  day_change_percent DECIMAL,
  risk_score DECIMAL,
  diversification_score DECIMAL,
  alerts_count INTEGER DEFAULT 0,
  recommendations_count INTEGER DEFAULT 0,
  digest_data JSONB,
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_portfolio_digest_history_user_id 
  ON portfolio_digest_history(user_id);
CREATE INDEX IF NOT EXISTS idx_portfolio_digest_history_sent_at 
  ON portfolio_digest_history(sent_at DESC);

-- Enable RLS
ALTER TABLE portfolio_digest_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own digest history"
  ON portfolio_digest_history FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can insert digest history"
  ON portfolio_digest_history FOR INSERT
  WITH CHECK (true);

-- 5. View scheduled jobs
SELECT * FROM cron.job WHERE jobname LIKE 'portfolio-digest%';

-- 6. To manually trigger the digest (for testing)
-- SELECT net.http_post(
--   url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/portfolio-digest',
--   headers := jsonb_build_object(
--     'Content-Type', 'application/json',
--     'Authorization', 'Bearer YOUR_SERVICE_ROLE_KEY'
--   )
-- );

-- 7. To disable digest for a user
-- UPDATE alert_preferences 
-- SET enabled = false 
-- WHERE user_id = 'USER_ID' AND alert_type = 'portfolio_digest';

-- 8. To unschedule the cron jobs (if needed)
-- SELECT cron.unschedule('portfolio-digest-morning');
-- SELECT cron.unschedule('portfolio-digest-evening');

-- ═══════════════════════════════════════════════════════════
-- NOTES:
-- 1. Replace YOUR_PROJECT_REF with your actual Supabase project reference
-- 2. Replace YOUR_SERVICE_ROLE_KEY with your service role key
-- 3. Adjust the cron schedule times based on your timezone
-- 4. Users can opt-out by updating their alert_preferences
-- ═══════════════════════════════════════════════════════════
