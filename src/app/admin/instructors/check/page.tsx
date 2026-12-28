import { InstructorReadinessList } from "@/components/admin/instructor-readiness-list";
import { pageTitle } from "@/lib/brand";
import { buildInstructorReadiness } from "@/lib/instructor-readiness";
import type { ReadinessFollower, ReadinessProfile } from "@/lib/instructor-readiness";
import { sortLineChoices, type LineBindChoice, type ProfileBindChoice } from "@/lib/line-bind";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: pageTitle("講師チェック") };

export default async function InstructorReadinessPage() {
  const admin = createAdminClient();
  const [{ data: profiles }, { data: followers }] = await Promise.all([
    admin
      .from("profiles")
      .select(
        "id, full_name, email, salon_name, salon_location, avatar_url, strengths, training_topics, work_description, is_public, line_user_id, line_display_name"
      )
      .eq("role", "instructor"),
    admin
      .from("line_followers")
      .select("line_user_id, display_name, status, audience, profile_id"),
  ]);

  const instructorIds = new Set((profiles || []).map((row) => row.id as string));
  const extraIds = Array.from(
    new Set(
      (followers || [])
        .map((row) => row.profile_id as string | null)
        .filter((id): id is string => typeof id === "string" && !instructorIds.has(id))
    )
  );
  const { data: others } = extraIds.length
    ? await admin.from("profiles").select("id, full_name").in("id", extraIds)
    : { data: [] };
  const otherNames = new Map(
    (others || []).map((row) => [row.id as string, (row.full_name as string | null) || null])
  );

  const readinessProfiles: ReadinessProfile[] = (profiles || []).map((row) => ({
    id: row.id as string,
    full_name: (row.full_name as string | null) || null,
    email: (row.email as string | null) || null,
    salon_name: (row.salon_name as string | null) || null,
    salon_location: (row.salon_location as string | null) || null,
    avatar_url: (row.avatar_url as string | null) || null,
    strengths: (row.strengths as string | null) || null,
    training_topics: (row.training_topics as string | null) || null,
    work_description: (row.work_description as string | null) || null,
    is_public: (row.is_public as boolean | null) ?? null,
    line_user_id: (row.line_user_id as string | null) || null,
    line_display_name: (row.line_display_name as string | null) || null,
  }));

  const readinessFollowers: ReadinessFollower[] = (followers || []).map((row) => ({
    line_user_id: row.line_user_id as string,
    display_name: (row.display_name as string | null) || null,
    status: row.status === "unfollowed" ? "unfollowed" : "followed",
    audience: row.audience === "instructor" ? "instructor" : "viewer",
    profile_id: (row.profile_id as string | null) || null,
  }));

  const { rows, unlinked } = buildInstructorReadiness(
    readinessProfiles,
    readinessFollowers,
    otherNames
  );

  const nameById = new Map<string, string | null>(otherNames);
  for (const profile of readinessProfiles) {
    nameById.set(profile.id, profile.full_name?.trim() || null);
  }

  const lineChoices: LineBindChoice[] = sortLineChoices(
    readinessFollowers.map((row) => ({
      lineUserId: row.line_user_id,
      displayName: row.display_name?.trim() || null,
      status: row.status,
      tiedToId: row.profile_id,
      tiedToName: row.profile_id ? nameById.get(row.profile_id) || "別の会員" : null,
    }))
  );

  const instructorChoices: ProfileBindChoice[] = rows.map((row) => ({
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    hasLine: row.lineLinked !== "none",
  }));

  return (
    <InstructorReadinessList
      rows={rows}
      unlinked={unlinked}
      lineChoices={lineChoices}
      instructorChoices={instructorChoices}
    />
  );
}
