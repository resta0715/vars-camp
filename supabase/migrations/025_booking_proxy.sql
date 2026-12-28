-- 申し込んだ本人が、同じサロンの会員1名を代理出席にできる。
-- クライアントからの直接更新は禁止。指定は /api/bookings/proxy（service role）だけ。

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS proxy_user_id UUID REFERENCES profiles(id);

CREATE INDEX IF NOT EXISTS idx_bookings_proxy_user_id
  ON bookings(proxy_user_id);

DROP POLICY IF EXISTS "bookings_select" ON bookings;
CREATE POLICY "bookings_select" ON bookings FOR SELECT
  USING (
    user_id = auth.uid()
    OR proxy_user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM seminars
      WHERE seminars.id = bookings.seminar_id
        AND seminars.instructor_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE OR REPLACE FUNCTION prevent_client_proxy_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NEW.proxy_user_id IS DISTINCT FROM OLD.proxy_user_id THEN
    RAISE EXCEPTION '代理出席は所定の手続きで指定してください';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS bookings_proxy_client_guard ON bookings;
CREATE TRIGGER bookings_proxy_client_guard
  BEFORE UPDATE ON bookings
  FOR EACH ROW
  EXECUTE FUNCTION prevent_client_proxy_change();
