import { NextResponse } from "next/server";
import { canAccessAdmin } from "@/lib/admin-access";
import {
  applicationEmailKey,
  selectVisibleApplications,
} from "@/lib/admin-application-rows";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const fetchCache = "force-no-store";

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

    const guests = guestResult.data || [];
    const members = memberResult.data || [];
    const { data: matchedProfiles } = await admin
      .from("profiles")
      .select("id, email")
      .or("role.eq.instructor,instructor_application_status.eq.approved");

    const profileIdByEmail = new Map<string, string>();
    for (const row of matchedProfiles || []) {
      const email = typeof row.email === "string" ? row.email.trim().toLowerCase() : "";
      if (email && row.id) profileIdByEmail.set(email, row.id);
    }

    const visible = selectVisibleApplications(guests, members);
    const guestWithProfiles = visible.guests.map((row) => ({
      ...row,
      profile_id: profileIdByEmail.get(applicationEmailKey(row.email)) || null,
    }));

    return NextResponse.json({
      guest: guestWithProfiles,
      members: visible.members,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "読み込みに失敗しました";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
