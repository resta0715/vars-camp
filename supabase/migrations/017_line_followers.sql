-- 公式LINEの友だち追加で届く固有ID（Uで始まる userId）
CREATE TABLE IF NOT EXISTS line_followers (
  line_user_id TEXT PRIMARY KEY,
  display_name TEXT,
  picture_url TEXT,
  language TEXT,
  status TEXT NOT NULL DEFAULT 'followed'
    CHECK (status IN ('followed', 'unfollowed')),
  followed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  unfollowed_at TIMESTAMPTZ,
  last_event_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_line_followers_status
  ON line_followers (status);
CREATE INDEX IF NOT EXISTS idx_line_followers_profile_id
  ON line_followers (profile_id)
  WHERE profile_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_line_followers_followed_at
  ON line_followers (followed_at DESC);

ALTER TABLE line_followers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "line_followers_select_admin"
  ON line_followers FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON line_followers TO service_role;
