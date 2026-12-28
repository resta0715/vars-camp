import type { SupabaseClient } from "@supabase/supabase-js";
import { toJstHour, toJstYmd } from "@/lib/academy-schedule";
import { ensureAuthUserId } from "@/lib/ensure-auth-user";
import { isJanLaunchYmd, janLaunchAt } from "@/lib/jan-launch";

export const JAN_CONFIRMED_TITLE = "1月ライブ講習";
export const JAN_CONFIRMED_DESCRIPTION =
  "2027年1月のライブ講習として予約が確定しています。タイトルと内容は、決まり次第更新します。";

export function janScheduledAt(ymd: string, hour: number): string {
  return janLaunchAt(ymd, hour).toISOString();
}

export function isSameJanSlot(scheduledAt: string, ymd: string, hour: number): boolean {
  return toJstYmd(scheduledAt) === ymd && toJstHour(scheduledAt) === hour;
}

async function promoteFreeProfile(
  admin: SupabaseClient,
  profile: { id: string; role: string | null; full_name: string | null },
  name: string
) {
  const patch: { role?: string; full_name?: string } = {};
  if (profile.role === "free") patch.role = "instructor";
  if (!profile.full_name?.trim()) patch.full_name = name;
  if (Object.keys(patch).length === 0) return;
  await admin.from("profiles").update(patch).eq("id", profile.id);
}

export async function resolveJanInstructorId(
  admin: SupabaseClient,
  email: string,
  name: string
): Promise<string> {
  const { data: existing } = await admin
    .from("profiles")
    .select("id, role, full_name")
    .ilike("email", email.replace(/[%_\\]/g, "\\$&"))
    .limit(1);
  const profile = existing?.[0] as
    | { id: string; role: string | null; full_name: string | null }
    | undefined;
  if (profile) {
    await promoteFreeProfile(admin, profile, name);
    return profile.id;
  }

  const id = await ensureAuthUserId(email, name);
  const { data: created } = await admin
    .from("profiles")
    .select("id, role, full_name")
    .eq("id", id)
    .maybeSingle();
  if (!created) {
    await admin.from("profiles").insert({
      id,
      email,
      full_name: name,
      role: "instructor",
    });
    return id;
  }
  await promoteFreeProfile(
    admin,
    created as { id: string; role: string | null; full_name: string | null },
    name
  );
  return id;
}

export async function insertJanConfirmedSeminar(
  admin: SupabaseClient,
  input: { instructorId: string; ymd: string; hour: number; publish?: boolean }
): Promise<{ id: string } | { error: string }> {
  const { data, error } = await admin
    .from("seminars")
    .insert({
      instructor_id: input.instructorId,
      title: JAN_CONFIRMED_TITLE,
      description: JAN_CONFIRMED_DESCRIPTION,
      seminar_type: "realtime",
      scheduled_at: janScheduledAt(input.ymd, input.hour),
      duration_minutes: 60,
      price: 0,
      is_published: input.publish === true,
      is_approved: true,
      tags: [],
    })
    .select("id")
    .single();
  if (error || !data) return { error: error?.message || "保存に失敗しました" };
  return { id: data.id as string };
}

export async function deleteJanSeminar(admin: SupabaseClient, id: string) {
  await admin.from("seminars").delete().eq("id", id);
}

export async function findOwnJanSeminar(
  admin: SupabaseClient,
  instructorId: string,
  ymd: string,
  hour: number
): Promise<string | null> {
  const { data } = await admin
    .from("seminars")
    .select("id, scheduled_at")
    .eq("instructor_id", instructorId)
    .gte("scheduled_at", "2027-01-16T00:00:00+09:00")
    .lt("scheduled_at", "2027-02-01T00:00:00+09:00");
  const hit = (data || []).find(
    (row) => row.scheduled_at && isSameJanSlot(row.scheduled_at as string, ymd, hour)
  );
  return (hit?.id as string | undefined) || null;
}

export async function deleteUnpublishedJanSeminar(
  admin: SupabaseClient,
  seminarId: string
): Promise<string | null> {
  const { data } = await admin
    .from("seminars")
    .select("id, scheduled_at, is_published")
    .eq("id", seminarId)
    .maybeSingle();
  if (!data?.scheduled_at) return "見つかりません";
  if (data.is_published) return "公開済みの研修は、研修管理から扱ってください";
  if (!isJanLaunchYmd(toJstYmd(data.scheduled_at as string))) {
    return "1月の本予約ではありません";
  }
  const { error } = await admin.from("seminars").delete().eq("id", seminarId);
  return error ? error.message : null;
}
