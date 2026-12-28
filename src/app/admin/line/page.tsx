import Link from "next/link";
import { LineAdminTools } from "@/components/admin/line-admin-tools";
import { RegisterLineMenus } from "@/components/admin/register-line-menus";
import { StaffLineMenuPanel } from "@/components/admin/staff-line-menu-panel";
import { createAdminClient } from "@/lib/supabase/admin";
import { pageTitle } from "@/lib/brand";
import { isStaffViewerMenuOn, listVarsStaffMenuPeople } from "@/lib/line-staff-menu";

export const dynamic = "force-dynamic";
export const metadata = { title: pageTitle("公式LINE") };

type Audience = "viewer" | "instructor";

export default async function AdminLinePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const audience: Audience = tab === "instructor" ? "instructor" : "viewer";
  const admin = createAdminClient();
  const { data: followers } = await admin
    .from("line_followers")
    .select(
      "line_user_id, display_name, picture_url, status, followed_at, profile_id, audience"
    )
    .order("followed_at", { ascending: false });
  const visible = (followers || []).filter((row) => row.audience === audience);

  const profileIds = Array.from(
    new Set(
      visible
        .map((row) => row.profile_id as string | null)
        .filter((id): id is string => Boolean(id))
    )
  );
  const { data: profiles } = profileIds.length
    ? await admin
        .from("profiles")
        .select("id, full_name, salon_name, role")
        .in("id", profileIds)
    : { data: [] };

  const { data: instructors } = await admin
    .from("profiles")
    .select("id, full_name, line_user_id")
    .eq("role", "instructor")
    .order("full_name", { ascending: true });

  const [staffViewerMenu, staffPeople] = await Promise.all([
    isStaffViewerMenuOn(),
    listVarsStaffMenuPeople(),
  ]);

  const names = new Map(
    (profiles || []).map((row) => [
      row.id as string,
      {
        full_name: (row.full_name as string | null) || null,
        salon_name: (row.salon_name as string | null) || null,
      },
    ])
  );

  return (
    <div>
      <RegisterLineMenus />
      <StaffLineMenuPanel
        enabled={staffViewerMenu}
        people={staffPeople.map((person) => ({
          name: person.name,
          linked: person.linked,
        }))}
      />
      <div className="mb-6 rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-600">
        <p className="font-medium text-gray-900">既存講師への一度きり接続</p>
        <p className="mt-1">
          23人に渡すURLは
          <Link href="/instructor/line-connect" className="mx-1 font-medium text-brand-700 underline">
            /instructor/line-connect
          </Link>
          です。ログイン済みならその場で「LINEをつなぐ」、未ログインなら講師ログインへ戻り、つながったあとこちらへ戻ります。
        </p>
      </div>
      <LineAdminTools
        audience={audience}
        title={audience === "instructor" ? "講師メニューの友だち" : "視聴者メニューの友だち"}
        description={
          audience === "instructor"
            ? "公式LINEの講師フラグが付いている人です。承認後にこちらへ切り替わります。"
            : "公式LINEの初期フラグ（視聴者）の人です。サイト会員とまだ紐づいていない人も残ります。"
        }
        linkedLabel={audience === "instructor" ? "講師" : "会員"}
        instructors={(instructors || []).map((row) => ({
          id: row.id as string,
          full_name: (row.full_name as string | null) || null,
          line_connected: Boolean(row.line_user_id),
        }))}
        targets={(followers || []).map((row) => ({
          line_user_id: row.line_user_id as string,
          display_name: (row.display_name as string | null) || null,
          status: row.status === "unfollowed" ? ("unfollowed" as const) : ("followed" as const),
          audience: row.audience === "instructor" ? ("instructor" as const) : ("viewer" as const),
          linked: Boolean(row.profile_id),
        }))}
        followers={visible.map((row) => {
          const member = row.profile_id ? names.get(row.profile_id as string) : null;
          return {
            line_user_id: row.line_user_id as string,
            display_name: (row.display_name as string | null) || null,
            picture_url: (row.picture_url as string | null) || null,
            status: row.status === "unfollowed" ? ("unfollowed" as const) : ("followed" as const),
            followed_at: row.followed_at as string,
            member_name: member?.full_name || null,
            salon_name: member?.salon_name || null,
            profile_id: (row.profile_id as string | null) || null,
          };
        })}
      />
    </div>
  );
}
