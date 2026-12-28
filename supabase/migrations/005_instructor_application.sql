-- ============================================
-- 講師申込フィールド拡張
-- Googleフォームをサイト内登録フォームに統一
-- ============================================

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS website_url TEXT,
  ADD COLUMN IF NOT EXISTS business_type TEXT,
  ADD COLUMN IF NOT EXISTS instructor_application_status TEXT
    CHECK (instructor_application_status IN ('pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS interest_level TEXT,
  ADD COLUMN IF NOT EXISTS preferred_time_slot TEXT,
  ADD COLUMN IF NOT EXISTS qa_preference TEXT,
  ADD COLUMN IF NOT EXISTS delivery_preference TEXT,
  ADD COLUMN IF NOT EXISTS archive_permission TEXT,
  ADD COLUMN IF NOT EXISTS lecture_frequency TEXT,
  ADD COLUMN IF NOT EXISTS contact_preference TEXT,
  ADD COLUMN IF NOT EXISTS line_intro_ok BOOLEAN,
  ADD COLUMN IF NOT EXISTS application_notes TEXT,
  ADD COLUMN IF NOT EXISTS applied_at TIMESTAMPTZ;

-- 管理者は全会員のプロフィールを更新可能（講師承認・権限変更用）
DROP POLICY IF EXISTS "profiles_update_admin" ON profiles;
CREATE POLICY "profiles_update_admin" ON profiles FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );
