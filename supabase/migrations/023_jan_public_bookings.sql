-- 1月ライブ講習のログイン不要仮押さえ。
-- 1日1行。メールアドレスも1人1枠。中身（名前・メール）は service_role だけが読む。

CREATE TABLE IF NOT EXISTS jan_public_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign TEXT NOT NULL DEFAULT '2027-01',
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  ymd TEXT NOT NULL,
  hour INT NOT NULL CHECK (hour IN (18, 19, 20)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS jan_public_bookings_one_day
  ON jan_public_bookings (campaign, ymd);

CREATE UNIQUE INDEX IF NOT EXISTS jan_public_bookings_one_email
  ON jan_public_bookings (campaign, email);

CREATE INDEX IF NOT EXISTS jan_public_bookings_campaign
  ON jan_public_bookings (campaign);

ALTER TABLE jan_public_bookings ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON jan_public_bookings TO service_role;
