-- Service Role（管理者 API）が profiles を操作できるようにする
GRANT SELECT, INSERT, UPDATE, DELETE ON profiles TO service_role;
