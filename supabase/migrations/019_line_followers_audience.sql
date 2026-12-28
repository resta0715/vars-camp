ALTER TABLE line_followers
  ADD COLUMN IF NOT EXISTS audience TEXT NOT NULL DEFAULT 'viewer';

ALTER TABLE line_followers
  DROP CONSTRAINT IF EXISTS line_followers_audience_check;

ALTER TABLE line_followers
  ADD CONSTRAINT line_followers_audience_check
  CHECK (audience IN ('viewer', 'instructor'));

CREATE INDEX IF NOT EXISTS idx_line_followers_audience_followed
  ON line_followers (audience, followed_at DESC);
