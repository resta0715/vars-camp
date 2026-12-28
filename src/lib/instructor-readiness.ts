export type LineFriendStatus = "followed" | "unfollowed" | "none";
export type LineLinkStatus = "linked" | "partial" | "none";
export type LineMenu = "instructor" | "viewer" | null;

export type ReadinessProfile = {
  id: string;
  full_name: string | null;
  email: string | null;
  salon_name: string | null;
  salon_location: string | null;
  avatar_url: string | null;
  strengths: string | null;
  training_topics: string | null;
  work_description: string | null;
  is_public: boolean | null;
  line_user_id: string | null;
  line_display_name: string | null;
};

export type ReadinessFollower = {
  line_user_id: string;
  display_name: string | null;
  status: "followed" | "unfollowed";
  audience: "viewer" | "instructor";
  profile_id: string | null;
};

export type ReadinessRow = {
  id: string;
  fullName: string | null;
  email: string | null;
  avatarUrl: string | null;
  isPublic: boolean;
  profileRegistered: boolean;
  profileMissing: string[];
  photoMissing: boolean;
  lineFriend: LineFriendStatus;
  lineLinked: LineLinkStatus;
  lineNote: string | null;
  lineName: string | null;
  menu: LineMenu;
  needsAction: boolean;
};

export type UnlinkedInstructorLine = {
  lineUserId: string;
  displayName: string | null;
  status: "followed" | "unfollowed";
  note: string;
  tiedToName: string | null;
};

function filled(value: string | null | undefined): boolean {
  return Boolean(value?.trim());
}

function profileGaps(profile: ReadinessProfile): { missing: string[]; photoMissing: boolean } {
  const missing: string[] = [];
  if (!filled(profile.full_name)) missing.push("名前");
  if (!filled(profile.salon_name) && !filled(profile.salon_location)) {
    missing.push("サロン・拠点");
  }
  if (
    !filled(profile.strengths) &&
    !filled(profile.training_topics) &&
    !filled(profile.work_description)
  ) {
    missing.push("自己紹介");
  }
  return { missing, photoMissing: !filled(profile.avatar_url) };
}

function preferFollower(rows: ReadinessFollower[]): ReadinessFollower | null {
  if (rows.length === 0) return null;
  return [...rows].sort((a, b) => scoreFollower(b) - scoreFollower(a))[0];
}

function scoreFollower(row: ReadinessFollower): number {
  return (row.status === "followed" ? 2 : 0) + (row.audience === "instructor" ? 1 : 0);
}

export function buildInstructorReadiness(
  profiles: ReadinessProfile[],
  followers: ReadinessFollower[],
  otherNames: Map<string, string | null>
): { rows: ReadinessRow[]; unlinked: UnlinkedInstructorLine[] } {
  const instructorIds = new Set(profiles.map((profile) => profile.id));
  const names = new Map(otherNames);
  for (const profile of profiles) {
    names.set(profile.id, profile.full_name?.trim() || null);
  }
  const byLine = new Map(followers.map((row) => [row.line_user_id, row]));
  const byProfile = new Map<string, ReadinessFollower[]>();
  for (const row of followers) {
    if (!row.profile_id || !instructorIds.has(row.profile_id)) continue;
    const list = byProfile.get(row.profile_id) || [];
    list.push(row);
    byProfile.set(row.profile_id, list);
  }

  const usedLineIds = new Set<string>();

  const rows = profiles.map((profile) => {
    const profileLineId = profile.line_user_id?.trim() || null;
    const pointed = preferFollower(byProfile.get(profile.id) || []);
    const owned = profileLineId ? byLine.get(profileLineId) || null : null;
    const follower = owned || pointed;
    if (follower) usedLineIds.add(follower.line_user_id);
    if (owned) usedLineIds.add(owned.line_user_id);
    if (pointed) usedLineIds.add(pointed.line_user_id);

    const profilePointsAtFollower = Boolean(
      profileLineId && follower && follower.line_user_id === profileLineId
    );
    const followerPointsAtProfile = Boolean(follower && follower.profile_id === profile.id);
    const split =
      Boolean(owned && pointed && owned.line_user_id !== pointed.line_user_id);

    let lineLinked: LineLinkStatus = "none";
    let lineNote: string | null = null;
    if (split) {
      lineLinked = "partial";
      lineNote = "プロフィールのLINE IDと、この講師を指す友だち記録が別々です";
    } else if (profilePointsAtFollower && followerPointsAtProfile) {
      lineLinked = "linked";
    } else if (profileLineId || follower) {
      lineLinked = "partial";
      if (profileLineId && !owned && !pointed) {
        lineNote = "プロフィールにLINE IDはありますが、友だち記録がありません";
      } else if (follower && !profileLineId) {
        lineNote = "友だち記録だけがこの講師を指しています";
      } else if (profileLineId && follower && follower.line_user_id !== profileLineId) {
        lineNote = "プロフィールのLINE IDと、この講師を指す友だち記録が別々です";
      } else if (owned && owned.profile_id && owned.profile_id !== profile.id) {
        const other = names.get(owned.profile_id);
        lineNote = other
          ? `このLINEは「${other}」に向いています`
          : "このLINEは別の会員に向いています";
      } else {
        lineNote = "片側だけ結びついています";
      }
    }

    const lineFriend: LineFriendStatus = !follower
      ? "none"
      : follower.status === "followed"
        ? "followed"
        : "unfollowed";
    const menu: LineMenu = follower?.audience ?? null;
    const { missing, photoMissing } = profileGaps(profile);
    const profileRegistered = missing.length === 0;
    const menuMismatch = lineFriend === "followed" && menu !== "instructor";
    const needsAction =
      !profileRegistered || lineFriend !== "followed" || lineLinked !== "linked" || menuMismatch;

    return {
      id: profile.id,
      fullName: profile.full_name?.trim() || null,
      email: profile.email,
      avatarUrl: filled(profile.avatar_url) ? profile.avatar_url : null,
      isPublic: profile.is_public === true,
      profileRegistered,
      profileMissing: missing,
      photoMissing,
      lineFriend,
      lineLinked,
      lineNote,
      lineName: follower?.display_name?.trim() || profile.line_display_name?.trim() || null,
      menu,
      needsAction,
    };
  });

  rows.sort((a, b) => {
    if (a.needsAction !== b.needsAction) return a.needsAction ? -1 : 1;
    return (a.fullName || a.email || "").localeCompare(b.fullName || b.email || "", "ja");
  });

  const unlinked: UnlinkedInstructorLine[] = [];
  for (const row of followers) {
    if (row.audience !== "instructor") continue;
    if (usedLineIds.has(row.line_user_id)) continue;
    let note = "講師アカウントと結びついていません";
    let tiedToName: string | null = null;
    if (row.profile_id) {
      const other = names.get(row.profile_id);
      tiedToName = other || "別の会員";
      note = other
        ? `「${other}」に向いていますが、講師ではありません`
        : "講師以外の会員に向いています";
    }
    unlinked.push({
      lineUserId: row.line_user_id,
      displayName: row.display_name?.trim() || null,
      status: row.status,
      note,
      tiedToName,
    });
  }
  unlinked.sort((a, b) =>
    (a.displayName || "").localeCompare(b.displayName || "", "ja")
  );

  return { rows, unlinked };
}
