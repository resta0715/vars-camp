import { NextResponse } from "next/server";
import { canAccessAdmin } from "@/lib/admin-access";
import { registerUnifiedRichMenus } from "@/lib/line-rich-menu-upload";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (!canAccessAdmin(profile?.role, user.email)) {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  try {
    const ids = await registerUnifiedRichMenus();
    return NextResponse.json({ ok: true, ...ids });
  } catch (error) {
    const message = error instanceof Error ? error.message : "登録に失敗しました";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
