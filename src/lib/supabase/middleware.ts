import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { instructorPanelPath } from "@/lib/instructor-panel-path";

/** `/instructor` 配下のみ保護。`/instructors`（講師一覧）は公開ページ。 */
function isProtectedPath(pathname: string): boolean {
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) return true;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return true;
  if (pathname === "/instructor" || pathname.startsWith("/instructor/")) return true;
  if (pathname === "/auth/line-connect") return true;
  if (pathname === "/auth/instructor-recovery") return true;
  return false;
}

function loginRedirectTarget(request: NextRequest): string {
  const pathname = request.nextUrl.pathname;
  if (pathname === "/auth/instructor-recovery") {
    return (
      instructorPanelPath(`/auth/instructor-recovery${request.nextUrl.search}`) ||
      "/instructor"
    );
  }
  return `${pathname}${request.nextUrl.search}`;
}

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (!isProtectedPath(pathname)) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options as any)
          );
        },
      },
    }
  );

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    const url = request.nextUrl.clone();
    const isSalonPath =
      pathname === "/dashboard" || pathname.startsWith("/dashboard/");
    url.pathname = isSalonPath ? "/auth/salon" : "/auth/login";
    url.search = "";
    url.searchParams.set("redirect", loginRedirectTarget(request));
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
