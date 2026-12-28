export const LINE_CONNECT_PATH = "/auth/line-connect";
export const INSTRUCTOR_LINE_CONNECT_PATH = "/instructor/line-connect";

export const AUTH_FAILED_MESSAGE =
  "ログインがキャンセルされたか、失敗しました。もう一度お試しください。";

export function loginStartPath(value: string | null | undefined): "/auth/login" | "/auth/salon" {
  return pathOnly(value || "") === "/auth/salon" ? "/auth/salon" : "/auth/login";
}

export const LINE_CONNECT_ERRORS: Record<string, string> = {
  not_instructor:
    "いまログインしているアカウントは講師ではありません。講師の方は、LINEでログインし直すか、申請時のメールの Google で入ってください。",
  no_line_id: "LINEの固有IDを取得できませんでした。もう一度お試しください。",
  already_linked: "このLINEは別の会員に既に結びついています。運営に連絡してください。",
  attach_failed: "LINEの接続に失敗しました。しばらくしてから再度お試しください。",
  auth_failed: "LINEとの接続がキャンセルされたか、失敗しました。",
};

export function pathOnly(value: string): string {
  return value.split("?")[0] || value;
}

export function isLineConnectPath(value: string): boolean {
  const path = pathOnly(value);
  return path === LINE_CONNECT_PATH || path === INSTRUCTOR_LINE_CONNECT_PATH;
}

export function isInstructorLineConnectPath(value: string): boolean {
  return pathOnly(value) === INSTRUCTOR_LINE_CONNECT_PATH;
}

export function safeAppPath(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  return value;
}

/** 公式LINE友だち追加URL。コード／環境に無いときは画面では文言だけ出す。 */
export function lineOaAddUrl(): string | null {
  const value = process.env.NEXT_PUBLIC_LINE_OA_ADD_URL?.trim();
  if (!value) return null;
  if (value.startsWith("https://line.me/") || value.startsWith("https://lin.ee/")) {
    return value;
  }
  return null;
}

export function lineConnectHref(next?: string | null): string {
  const dest = safeAppPath(next, "/dashboard");
  if (isLineConnectPath(dest)) return dest;
  return `${LINE_CONNECT_PATH}?redirect=${encodeURIComponent(dest)}`;
}

export function withSearch(pathAndQuery: string, patch: Record<string, string | null>): string {
  const url = new URL(pathAndQuery, "http://local.invalid");
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  return `${url.pathname}${url.search}`;
}

export function lineConnectErrorMessage(code?: string | null): string | null {
  if (!code) return null;
  return LINE_CONNECT_ERRORS[code] || LINE_CONNECT_ERRORS.auth_failed;
}
