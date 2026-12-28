ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS line_user_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_line_user_id
  ON profiles (line_user_id)
  WHERE line_user_id IS NOT NULL;

ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS plan TEXT
    CHECK (plan IS NULL OR plan IN ('monthly', 'annual', 'open')),
  ADD COLUMN IF NOT EXISTS cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS pending_plan TEXT
    CHECK (pending_plan IS NULL OR pending_plan IN ('monthly', 'annual', 'open')),
  ADD COLUMN IF NOT EXISTS renewal_alert_for DATE;

CREATE TABLE IF NOT EXISTS subscription_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  maturity_date DATE NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('line', 'in_app')),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (subscription_id, maturity_date, channel)
);

ALTER TABLE subscription_alerts ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON subscription_alerts TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON notifications TO service_role;
