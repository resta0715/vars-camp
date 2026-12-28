-- 講師の仮予約。ブラウザのログインセッション（authenticated）が
-- instructor_holds を直接読み書きするため、テーブル権限を付ける。
-- 006 は RLS のみで、authenticated への GRANT がなかった。
-- anon には付けない。行の範囲は既存ポリシー（本人または管理者）のまま。
-- id は gen_random_uuid() のため、シーケンス権限は不要。

GRANT SELECT, INSERT, UPDATE, DELETE ON public.instructor_holds TO authenticated;
