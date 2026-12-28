import { NextRequest, NextResponse } from "next/server";
import { canAccessAdmin } from "@/lib/admin-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, email")
    .eq("id", user.id)
    .single();

  const isAdmin = canAccessAdmin(profile?.role, user.email);
  if (profile?.role !== "instructor" && !isAdmin) {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  let body: { title?: string; description?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  const title = body.title?.trim() || "";
  if (!title) {
    return NextResponse.json({ error: "タイトルは必須です" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: seminar } = await admin
    .from("seminars")
    .select("id, instructor_id")
    .eq("id", id)
    .maybeSingle();

  if (!seminar) {
    return NextResponse.json({ error: "講習が見つかりません" }, { status: 404 });
  }
  if (seminar.instructor_id !== user.id && !isAdmin) {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  const { error } = await admin
    .from("seminars")
    .update({
      title,
      description: body.description?.trim() || "",
    })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
