import { SALON_TEST_EMAIL } from "@/lib/salon-test-account";

export const ADMIN_DEV_EMAILS = [
  "mdit2416@gmail.com",
  "nobuo.2.17.93@gmail.com",
  "var-s.no.1@comet.ocn.ne.jp",
];

/**
 * リハーサル用の権限切り替え。管理者パネル権限とは別。
 * 上田 友也（講師ログイン）を含む。山野井信夫は ADMIN_DEV_EMAILS 側。
 */
export const ROLE_SWITCH_EMAILS = [
  ...ADMIN_DEV_EMAILS,
  "to11mo28ya@gmail.com",
];

const INTERNAL_ACCOUNT_EMAILS = new Set(
  [...ADMIN_DEV_EMAILS, SALON_TEST_EMAIL, "vars.v.akademi@gmail.com", "test@vars-camp.dev"].map((email) =>
    email.trim().toLowerCase()
  )
);

function normalizeEmail(email: string | null | undefined): string {
  return (email || "").trim().toLowerCase();
}

export function canAccessAdmin(
  role: string | null | undefined,
  email: string | null | undefined
): boolean {
  return role === "admin" || ADMIN_DEV_EMAILS.includes(email || "");
}

/** 開発用：権限切り替え。講師・会員ロールでも、許可メールなら使える */
export function canSwitchRole(email: string | null | undefined): boolean {
  const value = normalizeEmail(email);
  if (!value) return false;
  return ROLE_SWITCH_EMAILS.some((item) => item.trim().toLowerCase() === value);
}

/** 権限切り替えで視聴者側にしているとき。担当講師や開発用メールでも、公開ページは会員として扱う */
export function isViewerRole(role: string | null | undefined): boolean {
  return role === "subscriber" || role === "free";
}

/** 運営・デモ・テスト。会員管理には出さない */
export function isInternalAccountEmail(email: string | null | undefined): boolean {
  return INTERNAL_ACCOUNT_EMAILS.has((email || "").trim().toLowerCase());
}
