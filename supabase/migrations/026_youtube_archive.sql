-- Zoomクラウド録画を YouTube 限定公開へ上げるための接続と待ち行列
-- トークンは service_role だけが読む。ブラウザからは見えない。

CREATE TABLE IF NOT EXISTS public.youtube_account (
  id integer PRIMARY KEY,
  email text NOT NULL,
  refresh_token text NOT NULL,
  connected_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT youtube_account_singleton CHECK (id = 1)
);

CREATE TABLE IF NOT EXISTS public.recording_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seminar_id uuid NOT NULL REFERENCES public.seminars(id) ON DELETE CASCADE,
  zoom_meeting_id text NOT NULL,
  zoom_file_id text NOT NULL,
  download_url text NOT NULL,
  file_size bigint,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  youtube_video_id text,
  error text,
  attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recording_uploads_status CHECK (status IN ('pending', 'uploading', 'done', 'failed')),
  CONSTRAINT recording_uploads_meeting_file UNIQUE (zoom_meeting_id, zoom_file_id)
);

CREATE INDEX IF NOT EXISTS idx_recording_uploads_status
  ON public.recording_uploads (status, created_at);

ALTER TABLE public.youtube_account ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recording_uploads ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.youtube_account TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recording_uploads TO service_role;
