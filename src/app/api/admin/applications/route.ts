import { NextResponse } from "next/server";
import { canAccessAdmin } from "@/lib/admin-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!canAccessAdmin(profile?.role, user.email)) {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  try {
    const admin = createAdminClient();

    const [guestResult, memberResult] = await Promise.all([
      admin
        .from("instructor_application_submissions")
        .select("*")
        .order("created_at", { ascending: false }),
      admin
        .from("profiles")
        .select("*")
        .not("instructor_application_status", "is", null)
        .order("applied_at", { ascending: false }),
    ]);

    if (guestResult.error) {
      return NextResponse.json({ error: guestResult.error.message }, { status: 500 });
    }
    if (memberResult.error) {
      return NextResponse.json({ error: memberResult.error.message }, { status: 500 });
    }

    return NextResponse.json({
      guest: guestResult.data || [],
      members: memberResult.data || [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "読み込みに失敗しました";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
