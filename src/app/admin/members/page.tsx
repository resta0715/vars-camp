import { MembersAdminList } from "@/components/admin/members-admin-list";
import {
  buildAdminMembersList,
  type AdminMemberFollower,
  type AdminMemberProfile,
  type AdminMemberStaffProfile,
} from "@/lib/admin-members";
import { pageTitle } from "@/lib/brand";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: pageTitle("会員管理") };

export default async function MembersPage() {
  const admin = createAdminClient();
  const [{ data: profiles }, { data: staff }, { data: followers }] = await Promise.all([
    admin
      .from("profiles")
      .select(
        "id, full_name, email, salon_name, phone, role, line_user_id, line_display_name, auth_provider, created_at"
      )
      .in("role", ["subscriber", "free"])
      .order("created_at", { ascending: false }),
    admin
      .from("profiles")
      .select("id, full_name, email, role, line_user_id, line_display_name")
      .in("role", ["instructor", "admin"]),
    admin
      .from("line_followers")
      .select("line_user_id, display_name, status, audience, profile_id, followed_at")
      .order("followed_at", { ascending: false }),
  ]);

  const { members, lineOnly } = buildAdminMembersList({
    profiles: (profiles || []) as AdminMemberProfile[],
    staff: (staff || []) as AdminMemberStaffProfile[],
    followers: (followers || []) as AdminMemberFollower[],
  });

  return <MembersAdminList members={members} lineOnly={lineOnly} />;
}
