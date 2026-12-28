/**
 * Supabase のカスタムOAuthプロバイダ（手動設定の LINE Login）。
 * サイトの LINE ログインと公式LINE（Messaging API）は別チャネル。
 * ユーザーIDはプロバイダごとに異なり得る。ログインIDを公式LINEのユーザーIDだと決め打ちしない。
 */
export const LINE_SUPABASE_PROVIDER = "custom:line" as const;
