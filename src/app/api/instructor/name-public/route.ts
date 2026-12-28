import { NextRequest, NextResponse } from "next/server";
import { canAccessAdmin } from "@/lib/admin-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function PATCH(request: NextRequest) {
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

  const isAdmin = canAccessAdmin(actor?.role, user.email);

  let body: { instructor_id?: string; name_public?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  const instructorId =
    typeof body.instructor_id === "string" && body.instructor_id.trim()
      ? body.instructor_id.trim()
      : user.id;

  if (typeof body.name_public !== "boolean") {
    return NextResponse.json({ error: "name_public が不正です" }, { status: 400 });
  }

  const isSelf = instructorId === user.id;
  if (!isSelf && !isAdmin) {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  if (isSelf && !isAdmin && actor?.role !== "instructor") {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  const admin = createAdminClient();
  const { data: target, error: fetchError } = await admin
    .from("profiles")
    .select("id")
    .eq("id", instructorId)
    .maybeSingle();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }
  if (!target) {
    return NextResponse.json({ error: "講師が見つかりません" }, { status: 404 });
  }

  const { error: updateError } = await admin
    .from("profiles")
    .update({ name_public: body.name_public })
    .eq("id", instructorId);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, name_public: body.name_public });
}
