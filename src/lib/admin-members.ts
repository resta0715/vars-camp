import { isInternalAccountEmail, isViewerRole } from "@/lib/admin-access";

export type AdminMemberRole = "subscriber" | "free";

export type AdminMemberProfile = {
  id: string;
  full_name: string | null;
  email: string | null;
  salon_name: string | null;
  phone: string | null;
  role: string | null;
  line_user_id: string | null;
  line_display_name: string | null;
  auth_provider: string | null;
  created_at: string | null;
};

export type AdminMemberStaffProfile = {
  id: string;
  full_name: string | null;
  email: string | null;
  role: string | null;
  line_user_id: string | null;
  line_display_name: string | null;
};

export type AdminMemberFollower = {
  line_user_id: string;
  display_name: string | null;
  status: string | null;
  audience: string | null;
  profile_id: string | null;
  followed_at: string | null;
};

export type AdminMemberRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  salon_name: string | null;
  phone: string | null;
  role: AdminMemberRole;
  line_user_id: string | null;
  line_display_name: string | null;
  auth_provider: string | null;
  created_at: string | null;
  lineNote: string | null;
};

export type AdminLineOnlyViewer = {
  line_user_id: string;
  display_name: string | null;
  status: "followed" | "unfollowed";
  followed_at: string | null;
  note: string;
};

export function normalizePersonName(value: string | null | undefined): string {
  return (value || "")
    .normalize("NFKC")
    .replace(/[\s\u3000]+/g, "")
    .toLowerCase();
}

function addName(keys: Set<string>, value: string | null | undefined) {
  const key = normalizePersonName(value);
  if (key) keys.add(key);
}

export function staffIdentityKeys(
  staff: AdminMemberStaffProfile[],
  followers: AdminMemberFollower[]
): { keys: Set<string>; fullNames: string[] } {
  const keys = new Set<string>();
  const fullNames: string[] = [];
  const staffIds = new Set(staff.map((row) => row.id));

  for (const person of staff) {
    addName(keys, person.full_name);
    addName(keys, person.line_display_name);
    const full = normalizePersonName(person.full_name);
    if (full) fullNames.push(full);
  }

  for (const follower of followers) {
    if (follower.profile_id && staffIds.has(follower.profile_id)) {
      addName(keys, follower.display_name);
    }
    if (follower.audience === "instructor") {
      addName(keys, follower.display_name);
    }
  }

  return { keys, fullNames };
}

export function isStaffLeftoverViewer(
  profile: Pick<AdminMemberProfile, "full_name" | "line_display_name" | "email" | "line_user_id">,
  staff: AdminMemberStaffProfile[],
  identity: { keys: Set<string>; fullNames: string[] }
): boolean {
  const email = (profile.email || "").trim().toLowerCase();
  if (email && staff.some((row) => (row.email || "").trim().toLowerCase() === email)) {
    return true;
  }
  if (profile.line_user_id && staff.some((row) => row.line_user_id === profile.line_user_id)) {
    return true;
  }

  const names = [normalizePersonName(profile.full_name), normalizePersonName(profile.line_display_name)];
  if (names.some((name) => name && identity.keys.has(name))) {
    return true;
  }

  const viewerName = names[0];
  if (!viewerName) return false;
  return identity.fullNames.some(
    (staffName) => staffName.length >= 3 && staffName !== viewerName && viewerName.includes(staffName)
  );
}

export function isListedViewerProfile(
  profile: AdminMemberProfile,
  staff: AdminMemberStaffProfile[],
  identity: { keys: Set<string>; fullNames: string[] }
): profile is AdminMemberProfile & { role: AdminMemberRole } {
  if (!isViewerRole(profile.role)) return false;
  if (isInternalAccountEmail(profile.email)) return false;
  if (isStaffLeftoverViewer(profile, staff, identity)) return false;
  return true;
}

function viewerNameKeys(row: AdminMemberRow): string[] {
  return [normalizePersonName(row.full_name), normalizePersonName(row.line_display_name)].filter(Boolean);
}

export function buildAdminMembersList(input: {
  profiles: AdminMemberProfile[];
  staff: AdminMemberStaffProfile[];
  followers: AdminMemberFollower[];
}): { members: AdminMemberRow[]; lineOnly: AdminLineOnlyViewer[] } {
  const identity = staffIdentityKeys(input.staff, input.followers);
  const members: AdminMemberRow[] = input.profiles
    .filter((profile) => isListedViewerProfile(profile, input.staff, identity))
    .map((profile) => ({
      id: profile.id,
      full_name: profile.full_name,
      email: profile.email,
      salon_name: profile.salon_name,
      phone: profile.phone,
      role: profile.role as AdminMemberRole,
      line_user_id: profile.line_user_id,
      line_display_name: profile.line_display_name,
      auth_provider: profile.auth_provider,
      created_at: profile.created_at,
      lineNote: null,
    }));

  const memberIds = new Set(members.map((row) => row.id));
  const memberLineIds = new Set(
    members.map((row) => row.line_user_id).filter((id): id is string => Boolean(id))
  );
  const usedLineIds = new Set(memberLineIds);
  const memberNames = new Set(members.flatMap(viewerNameKeys));
  const followersByLine = new Map(input.followers.map((row) => [row.line_user_id, row]));
  const followersByName = new Map<string, AdminMemberFollower[]>();
  for (const follower of input.followers) {
    const key = normalizePersonName(follower.display_name);
    if (!key) continue;
    const list = followersByName.get(key) || [];
    list.push(follower);
    followersByName.set(key, list);
  }

  for (const member of members) {
    if (member.line_user_id && followersByLine.has(member.line_user_id)) continue;
    const matched = viewerNameKeys(member)
      .flatMap((key) => followersByName.get(key) || [])
      .find((follower) => follower.audience !== "instructor");
    if (matched) {
      member.line_user_id = member.line_user_id || matched.line_user_id;
      member.line_display_name = member.line_display_name || matched.display_name;
      member.lineNote = "公式LINEの友だちですが、会員との結びつきがまだです";
      usedLineIds.add(matched.line_user_id);
    }
  }

  const lineOnly: AdminLineOnlyViewer[] = [];
  for (const follower of input.followers) {
    if (follower.audience === "instructor") continue;
    if (follower.status !== "followed") continue;
    if (usedLineIds.has(follower.line_user_id)) continue;
    if (follower.profile_id && memberIds.has(follower.profile_id)) continue;
    const nameKey = normalizePersonName(follower.display_name);
    if (nameKey && memberNames.has(nameKey)) continue;
    if (nameKey && identity.keys.has(nameKey)) continue;
    if (follower.profile_id) {
      const tied = input.staff.find((row) => row.id === follower.profile_id);
      if (tied) continue;
    }
    lineOnly.push({
      line_user_id: follower.line_user_id,
      display_name: follower.display_name,
      status: "followed",
      followed_at: follower.followed_at,
      note: follower.profile_id
        ? "公式LINEの視聴者登録です。結びついている会員は視聴者一覧にいません"
        : "公式LINEには登録済みですが、サイトの視聴者アカウントはまだありません",
    });
  }

  lineOnly.sort((a, b) => (b.followed_at || "").localeCompare(a.followed_at || ""));
  return { members, lineOnly };
}
