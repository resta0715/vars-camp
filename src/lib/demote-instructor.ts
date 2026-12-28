import { SUBSCRIPTION_ACCESS_STATUSES } from "@/lib/pricing";
import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/types/database";

export async function demoteInstructor(profileId: string): Promise<{
  nextRole: UserRole;
}> {
  const admin = createAdminClient();
  const { data: profile, error: fetchError } = await admin
    .from("profiles")
    .select("id, role, email, line_user_id")
    .eq("id", profileId)
    .maybeSingle();

  if (fetchError) throw new Error(fetchError.message);
  if (!profile) throw new Error("講師が見つかりません");
  if (profile.role === "admin") {
    throw new Error("管理者は講師から外せません");
  }

  const { data: subscriptions } = await admin
    .from("subscriptions")
    .select("status")
    .eq("user_id", profileId)
    .in("status", [...SUBSCRIPTION_ACCESS_STATUSES]);

  const nextRole: UserRole =
    (subscriptions || []).length > 0 ? "subscriber" : "free";

  const { error: updateError } = await admin
    .from("profiles")
    .update({
      role: nextRole,
      is_public: false,
      instructor_application_status: "rejected",
    })
    .eq("id", profileId);

  if (updateError) throw new Error(updateError.message);

  const email = profile.email?.trim();
  if (email) {
    const { error: submissionError } = await admin
      .from("instructor_application_submissions")
      .update({ status: "rejected" })
      .ilike("email", email)
      .in("status", ["pending", "approved"]);
    if (submissionError) throw new Error(submissionError.message);
  }

  const lineIds = new Set<string>();
  if (typeof profile.line_user_id === "string" && profile.line_user_id.startsWith("U")) {
    lineIds.add(profile.line_user_id);
  }
  const { data: followers } = await admin
    .from("line_followers")
    .select("line_user_id")
    .eq("profile_id", profileId);
  for (const row of followers || []) {
    if (typeof row.line_user_id === "string" && row.line_user_id.startsWith("U")) {
      lineIds.add(row.line_user_id);
    }
  }

  if (lineIds.size > 0) {
    const { setFollowerLineMenu } = await import("@/lib/line-menu");
    const ids = Array.from(lineIds);
    for (let i = 0; i < ids.length; i += 1) {
      await setFollowerLineMenu(ids[i], "viewer");
    }
  }

  return { nextRole };
}
