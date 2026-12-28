ALTER TABLE instructor_application_submissions
  ADD COLUMN IF NOT EXISTS line_user_id TEXT;

CREATE INDEX IF NOT EXISTS idx_instructor_applications_line_user
  ON instructor_application_submissions (line_user_id)
  WHERE line_user_id IS NOT NULL;
