import { NextRequest, NextResponse } from "next/server";
import { canAccessAdmin } from "@/lib/admin-access";
import { demoteInstructor } from "@/lib/demote-instructor";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  const { data: actor } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!canAccessAdmin(actor?.role, user.email)) {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "講師が指定されていません" }, { status: 400 });
  }
  if (id === user.id) {
    return NextResponse.json({ error: "自分自身は外せません" }, { status: 400 });
  }

  try {
    const result = await demoteInstructor(id);
    return NextResponse.json({ ok: true, nextRole: result.nextRole });
  } catch (err) {
    const message = err instanceof Error ? err.message : "取り消しに失敗しました";
    const status = message.includes("見つかりません") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
