/** 講師パネル、またはそこへ戻すリカバリー画面なら、戻り先の講師パスを返す。 */
export function instructorPanelPath(redirect: string | null | undefined): string | null {
  if (!redirect || !redirect.startsWith("/") || redirect.startsWith("//")) return null;

  const url = new URL(redirect, "http://local.invalid");
  if (url.pathname === "/instructor" || url.pathname.startsWith("/instructor/")) {
    return `${url.pathname}${url.search}`;
  }

  if (url.pathname === "/auth/instructor-recovery") {
    const nested = url.searchParams.get("redirect");
    if (nested && nested.startsWith("/") && !nested.startsWith("//")) {
      const nestedUrl = new URL(nested, "http://local.invalid");
      if (nestedUrl.pathname === "/instructor" || nestedUrl.pathname.startsWith("/instructor/")) {
        return `${nestedUrl.pathname}${nestedUrl.search}`;
      }
    }
    return "/instructor";
  }

  return null;
}

export function instructorRecoveryPath(redirect: string): string {
  const next = instructorPanelPath(redirect) || "/instructor";
  return `/auth/instructor-recovery?redirect=${encodeURIComponent(next)}`;
}

export function instructorLoginPath(redirect: string | null | undefined): string {
  const next = instructorPanelPath(redirect) || "/instructor";
  return `/auth/login?redirect=${encodeURIComponent(next)}`;
}
