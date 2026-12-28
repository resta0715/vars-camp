CREATE TABLE IF NOT EXISTS launch_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign TEXT NOT NULL DEFAULT '2027-01',
  token TEXT NOT NULL UNIQUE,
  instructor_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  claimed_ymd TEXT,
  claimed_hour INT,
  claimed_at TIMESTAMPTZ,
  unavailable_at TIMESTAMPTZ,
  hold_id UUID REFERENCES instructor_holds(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campaign, instructor_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS launch_invites_one_day
  ON launch_invites (campaign, claimed_ymd)
  WHERE claimed_ymd IS NOT NULL;

CREATE INDEX IF NOT EXISTS launch_invites_campaign
  ON launch_invites (campaign);

ALTER TABLE launch_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "launch_invites_select_admin"
  ON launch_invites FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON launch_invites TO service_role;
