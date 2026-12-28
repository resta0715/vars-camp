-- 公開講師一覧・詳細で氏名を出すかどうか。
-- カード自体の公開（is_public）とは別。false でも写真・プロフィール本文は出せる。
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS name_public BOOLEAN NOT NULL DEFAULT TRUE;

COMMENT ON COLUMN profiles.name_public IS
  '公開講師一覧・詳細で氏名を表示するか。false でもプロフィールカード自体は公開できる。';

-- 更新権限は既存ポリシーに合わせる:
--   profiles_update       … 本人
--   profiles_update_admin … role = admin
-- 公開 SELECT は profiles_select（全員可）のまま。フラグ自体は一覧描画に必要なので隠さない。

NOTIFY pgrst, 'reload schema';
