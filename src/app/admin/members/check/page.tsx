import { ViewerReadinessList } from "@/components/admin/viewer-readiness-list";
import { isInternalAccountEmail } from "@/lib/admin-access";
import {
  isListedViewerProfile,
  staffIdentityKeys,
  type AdminMemberFollower,
  type AdminMemberProfile,
  type AdminMemberStaffProfile,
} from "@/lib/admin-members";
import { pageTitle } from "@/lib/brand";
import { sortLineChoices, type LineBindChoice, type ProfileBindChoice } from "@/lib/line-bind";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildViewerReadiness } from "@/lib/viewer-readiness";
import type { ViewerReadinessFollower, ViewerReadinessProfile, ViewerRole } from "@/lib/viewer-readiness";

export const dynamic = "force-dynamic";
export const metadata = { title: pageTitle("視聴者チェック") };

function viewerRole(value: string | null): ViewerRole | null {
  if (value === "subscriber" || value === "free") return value;
  return null;
}

export default async function ViewerReadinessPage() {
  const admin = createAdminClient();
  const [{ data: profiles }, { data: staff }, { data: followers }] = await Promise.all([
    admin
      .from("profiles")
      .select("id, full_name, email, salon_name, phone, role, line_user_id, line_display_name")
      .in("role", ["subscriber", "free"]),
    admin
      .from("profiles")
      .select("id, full_name, email, role, line_user_id, line_display_name")
      .in("role", ["instructor", "admin"]),
    admin.from("line_followers").select("line_user_id, display_name, status, audience, profile_id"),
  ]);

  const staffRows = (staff || []) as AdminMemberStaffProfile[];
  const followerRows = (followers || []) as AdminMemberFollower[];
  const identity = staffIdentityKeys(staffRows, followerRows);

  const viewerProfiles: ViewerReadinessProfile[] = (profiles || []).flatMap((row) => {
    if (isInternalAccountEmail(row.email as string | null)) return [];
    const role = viewerRole(row.role as string | null);
    if (!role) return [];
    const profile = {
      id: row.id as string,
      full_name: (row.full_name as string | null) || null,
      email: (row.email as string | null) || null,
      salon_name: (row.salon_name as string | null) || null,
      phone: (row.phone as string | null) || null,
      role,
      line_user_id: (row.line_user_id as string | null) || null,
      line_display_name: (row.line_display_name as string | null) || null,
      auth_provider: null,
      created_at: null,
    } satisfies AdminMemberProfile;
    if (!isListedViewerProfile(profile, staffRows, identity)) return [];
    return [
      {
        id: row.id as string,
        full_name: (row.full_name as string | null) || null,
        email: (row.email as string | null) || null,
        salon_name: (row.salon_name as string | null) || null,
        phone: (row.phone as string | null) || null,
        role,
        line_user_id: (row.line_user_id as string | null) || null,
        line_display_name: (row.line_display_name as string | null) || null,
      },
    ];
  });

  const readinessFollowers: ViewerReadinessFollower[] = (followers || []).map((row) => ({
    line_user_id: row.line_user_id as string,
    display_name: (row.display_name as string | null) || null,
    status: row.status === "unfollowed" ? "unfollowed" : "followed",
    audience: row.audience === "instructor" ? "instructor" : "viewer",
    profile_id: (row.profile_id as string | null) || null,
  }));

  const viewerIds = new Set(viewerProfiles.map((row) => row.id));
  const extraIds = Array.from(
    new Set(
      readinessFollowers
        .map((row) => row.profile_id)
        .filter((id): id is string => typeof id === "string" && !viewerIds.has(id))
    )
  );
  const { data: others } = extraIds.length
    ? await admin.from("profiles").select("id, full_name").in("id", extraIds)
    : { data: [] };
  const otherNames = new Map(
    (others || []).map((row) => [row.id as string, (row.full_name as string | null) || null])
  );

  const { rows, unlinked } = buildViewerReadiness(viewerProfiles, readinessFollowers, otherNames);

  const nameById = new Map<string, string | null>(otherNames);
  for (const profile of viewerProfiles) {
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

  const viewerChoices: ProfileBindChoice[] = rows.map((row) => ({
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    hasLine: row.lineLinked !== "none",
  }));

  return (
    <ViewerReadinessList
      rows={rows}
      unlinked={unlinked}
      lineChoices={lineChoices}
      viewerChoices={viewerChoices}
    />
  );
}
