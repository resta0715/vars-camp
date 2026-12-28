import { NextRequest, NextResponse } from "next/server";
import { canAccessAdmin } from "@/lib/admin-access";
import {
  applyApprovedApplicationToProfile,
  buildPublicInstructorProfile,
  upsertInstructorProfile,
  type ApplicationSource,
} from "@/lib/promote-instructor-application";
import { submissionLineUserId } from "@/lib/line-apply-link";
import { attachLineUserToProfile } from "@/lib/line-followers";
import { pushLineText } from "@/lib/line";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { InstructorApplicationStatus } from "@/types/database";
import type { SupabaseClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const fetchCache = "force-no-store";

async function setPendingSubmissionsForEmail(
  admin: SupabaseClient,
  email: string | null | undefined,
  status: "approved" | "rejected"
) {
  const key = email?.trim().toLowerCase();
  if (!key) return;

  const { data, error } = await admin
    .from("instructor_application_submissions")
    .select("id, email")
    .eq("status", "pending");

  if (error) throw new Error(error.message);

  const ids = (data || [])
    .filter((row) => String(row.email || "").trim().toLowerCase() === key)
    .map((row) => row.id as string);
  if (ids.length === 0) return;

  const { error: updateError } = await admin
    .from("instructor_application_submissions")
    .update({ status })
    .in("id", ids);

  if (updateError) throw new Error(updateError.message);
}

export async function POST(request: NextRequest) {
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

  let body: {
    source?: ApplicationSource;
    id?: string;
    status?: InstructorApplicationStatus;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  const { source, id, status } = body;
  if (!source || !id || !status || !["approved", "rejected"].includes(status)) {
    return NextResponse.json({ error: "パラメータが不正です" }, { status: 400 });
  }

  try {
    const admin = createAdminClient();

    if (source === "member") {
      const { data: member, error: fetchError } = await admin
        .from("profiles")
        .select("*")
        .eq("id", id)
        .single();

      if (fetchError || !member) {
        return NextResponse.json({ error: "申込が見つかりません" }, { status: 404 });
      }

      if (status === "approved") {
        await upsertInstructorProfile(admin, id, buildPublicInstructorProfile(member));
      } else {
        const { error } = await admin
          .from("profiles")
          .update({ instructor_application_status: "rejected", is_public: false })
          .eq("id", id);

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
      }

      const decision: "approved" | "rejected" = status === "approved" ? "approved" : "rejected";
      await setPendingSubmissionsForEmail(admin, member.email, decision);

      if (status === "approved") {
        try {
          const { syncLineMenuByProfile } = await import("@/lib/line-menu");
          await syncLineMenuByProfile(id);
        } catch (err) {
          console.error("[instructor approve side effects]", err);
        }
      }

      return NextResponse.json({ success: true });
    }

    const { data: submission, error: submissionError } = await admin
      .from("instructor_application_submissions")
      .select("*")
      .eq("id", id)
      .single();

    if (submissionError || !submission) {
      return NextResponse.json({ error: "申込が見つかりません" }, { status: 404 });
    }

    if (status === "approved") {
      const userId = await applyApprovedApplicationToProfile(admin, submission, { overwrite: true });
      await setPendingSubmissionsForEmail(admin, submission.email, "approved");
      const { error: submissionUpdateError } = await admin
        .from("instructor_application_submissions")
        .update({ status: "approved" })
        .eq("id", id);

      if (submissionUpdateError) {
        return NextResponse.json({ error: submissionUpdateError.message }, { status: 500 });
      }

      try {
        const lineUserId = submissionLineUserId(submission.line_user_id);
        if (lineUserId) {
          const attached = await attachLineUserToProfile({
            lineUserId,
            profileId: userId,
            overwrite: true,
          });
          if (!attached.ok) {
            console.error("[line instructor approved]", attached.error);
          } else {
            const pushed = await pushLineText(
              lineUserId,
              "講師登録を承認しました。メニューを講師用に切り替えました。予約とマイページは、このトークのメニューから開けます。",
              "viewer"
            );
            if (!pushed.ok) {
              console.error("[line instructor approved]", pushed.error);
            }
          }
        }
        const { syncLineMenuByProfile } = await import("@/lib/line-menu");
        await syncLineMenuByProfile(userId);
      } catch (err) {
        console.error("[instructor approve side effects]", err);
      }

      return NextResponse.json({ success: true });
    }

    const { error: submissionUpdateError } = await admin
      .from("instructor_application_submissions")
      .update({ status })
      .eq("id", id);

    if (submissionUpdateError) {
      return NextResponse.json({ error: submissionUpdateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "処理に失敗しました";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
