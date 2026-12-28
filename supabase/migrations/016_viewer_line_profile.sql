ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS line_user_id TEXT,
  ADD COLUMN IF NOT EXISTS line_display_name TEXT,
  ADD COLUMN IF NOT EXISTS line_picture_url TEXT,
  ADD COLUMN IF NOT EXISTS auth_provider TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_line_user_id
  ON profiles (line_user_id)
  WHERE line_user_id IS NOT NULL;
