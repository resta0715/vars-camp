-- 公式LINE一本化: 友だちのメニュー区分（美容師/講師）と、受講者→講師の取り次ぎ

ALTER TABLE line_followers
  ADD COLUMN IF NOT EXISTS pending_action TEXT,
  ADD COLUMN IF NOT EXISTS pending_payload JSONB;

COMMENT ON COLUMN line_followers.audience IS
  '公式LINEのメニュー区分。viewer=美容師メニュー、instructor=講師メニュー。友だち追加時はviewer。講師承認後にinstructorへ切り替える。';

CREATE TABLE IF NOT EXISTS line_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON line_settings TO service_role;

CREATE TABLE IF NOT EXISTS line_relays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  viewer_line_user_id TEXT NOT NULL REFERENCES line_followers(line_user_id) ON DELETE CASCADE,
  instructor_line_user_id TEXT NOT NULL REFERENCES line_followers(line_user_id) ON DELETE CASCADE,
  instructor_profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  last_direction TEXT CHECK (last_direction IN ('viewer', 'instructor')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_line_relays_viewer_open
  ON line_relays (viewer_line_user_id, created_at DESC)
  WHERE status = 'open';

CREATE INDEX IF NOT EXISTS idx_line_relays_instructor_open
  ON line_relays (instructor_line_user_id, created_at DESC)
  WHERE status = 'open';

ALTER TABLE line_relays ENABLE ROW LEVEL SECURITY;

CREATE POLICY "line_relays_select_admin"
  ON line_relays FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON line_relays TO service_role;
