import { NextResponse } from "next/server";
import { canAccessAdmin } from "@/lib/admin-access";
import { createClient } from "@/lib/supabase/server";

export async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: "ログインが必要です" }, { status: 401 }) };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, email")
    .eq("id", user.id)
    .single();

  if (!canAccessAdmin(profile?.role, profile?.email || user.email)) {
    return { error: NextResponse.json({ error: "権限がありません" }, { status: 403 }) };
  }

  return { user };
}
