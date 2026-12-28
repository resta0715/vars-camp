import { NextRequest, NextResponse } from "next/server";
import { canAccessAdmin } from "@/lib/admin-access";
import { attachLineUserToProfile } from "@/lib/line-followers";
import { lineMenuForAccount } from "@/lib/line-staff-menu";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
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

  let body: { lineUserId?: string; profileId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  const lineUserId = body.lineUserId?.trim() || "";
  const profileId = body.profileId?.trim() || "";
  if (!lineUserId || !profileId) {
    return NextResponse.json({ error: "友だちと会員を選んでください" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id, role, email, full_name")
    .eq("id", profileId)
    .maybeSingle();

  if (!profile) {
    return NextResponse.json({ error: "会員が見つかりません" }, { status: 404 });
  }
  const role = profile.role as string | null;
  const isViewer = role === "subscriber" || role === "free";
  const isStaff = role === "instructor" || role === "admin";
  if (!isViewer && !isStaff) {
    return NextResponse.json({ error: "講師・視聴者・管理者のみ結びます" }, { status: 400 });
  }

  const { data: follower } = await admin
    .from("line_followers")
    .select("display_name, picture_url")
    .eq("line_user_id", lineUserId)
    .maybeSingle();

  const attached = await attachLineUserToProfile({
    lineUserId,
    profileId,
    displayName: (follower?.display_name as string | null) || null,
    pictureUrl: (follower?.picture_url as string | null) || null,
    overwrite: true,
    forceAudience: isViewer ? "viewer" : undefined,
  });

  if (!attached.ok) {
    return NextResponse.json({ error: attached.error }, { status: 400 });
  }

  const memberName = (profile.full_name as string | null) || "名前未設定";
  return NextResponse.json({
    ok: true,
    instructorName: memberName,
    memberName,
    audience: isViewer
      ? "viewer"
      : (await lineMenuForAccount({
          role,
          email: profile.email as string | null,
        })) || "instructor",
  });
}
