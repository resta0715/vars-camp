import type { LineFriendStatus, LineLinkStatus, LineMenu } from "@/lib/instructor-readiness";

export type ViewerRole = "subscriber" | "free";

export type ViewerReadinessProfile = {
  id: string;
  full_name: string | null;
  email: string | null;
  salon_name: string | null;
  phone: string | null;
  role: ViewerRole;
  line_user_id: string | null;
  line_display_name: string | null;
};

export type ViewerReadinessFollower = {
  line_user_id: string;
  display_name: string | null;
  status: "followed" | "unfollowed";
  audience: "viewer" | "instructor";
  profile_id: string | null;
};

export type ViewerReadinessRow = {
  id: string;
  fullName: string | null;
  email: string | null;
  role: ViewerRole;
  profileRegistered: boolean;
  profileMissing: string[];
  lineFriend: LineFriendStatus;
  lineLinked: LineLinkStatus;
  lineNote: string | null;
  lineName: string | null;
  menu: LineMenu;
  needsAction: boolean;
};

export type UnlinkedViewerLine = {
  lineUserId: string;
  displayName: string | null;
  status: "followed" | "unfollowed";
  note: string;
  tiedToName: string | null;
};

function filled(value: string | null | undefined): boolean {
  return Boolean(value?.trim());
}

function profileGaps(profile: ViewerReadinessProfile): string[] {
  const missing: string[] = [];
  if (!filled(profile.full_name)) missing.push("名前");
  if (!filled(profile.salon_name)) missing.push("サロン名");
  if (!filled(profile.phone)) missing.push("電話");
  return missing;
}

function preferFollower(rows: ViewerReadinessFollower[]): ViewerReadinessFollower | null {
  if (rows.length === 0) return null;
  return [...rows].sort((a, b) => scoreFollower(b) - scoreFollower(a))[0];
}

function scoreFollower(row: ViewerReadinessFollower): number {
  return (row.status === "followed" ? 2 : 0) + (row.audience === "viewer" ? 1 : 0);
}

export function buildViewerReadiness(
  profiles: ViewerReadinessProfile[],
  followers: ViewerReadinessFollower[],
  otherNames: Map<string, string | null>
): { rows: ViewerReadinessRow[]; unlinked: UnlinkedViewerLine[] } {
  const viewerIds = new Set(profiles.map((profile) => profile.id));
  const names = new Map(otherNames);
  for (const profile of profiles) {
    names.set(profile.id, profile.full_name?.trim() || null);
  }
  const byLine = new Map(followers.map((row) => [row.line_user_id, row]));
  const byProfile = new Map<string, ViewerReadinessFollower[]>();
  for (const row of followers) {
    if (!row.profile_id || !viewerIds.has(row.profile_id)) continue;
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
    const split = Boolean(owned && pointed && owned.line_user_id !== pointed.line_user_id);

    let lineLinked: LineLinkStatus = "none";
    let lineNote: string | null = null;
    if (split) {
      lineLinked = "partial";
      lineNote = "プロフィールのLINE IDと、この会員を指す友だち記録が別々です";
    } else if (profilePointsAtFollower && followerPointsAtProfile) {
      lineLinked = "linked";
    } else if (profileLineId || follower) {
      lineLinked = "partial";
      if (profileLineId && !owned && !pointed) {
        lineNote = "プロフィールにLINE IDはありますが、友だち記録がありません";
      } else if (follower && !profileLineId) {
        lineNote = "友だち記録だけがこの会員を指しています";
      } else if (profileLineId && follower && follower.line_user_id !== profileLineId) {
        lineNote = "プロフィールのLINE IDと、この会員を指す友だち記録が別々です";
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
    const profileMissing = profileGaps(profile);
    const profileRegistered = profileMissing.length === 0;
    const menuMismatch = lineFriend === "followed" && menu !== "viewer";
    const needsAction =
      !profileRegistered || lineFriend !== "followed" || lineLinked !== "linked" || menuMismatch;

    return {
      id: profile.id,
      fullName: profile.full_name?.trim() || null,
      email: profile.email,
      role: profile.role,
      profileRegistered,
      profileMissing,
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

  const unlinked: UnlinkedViewerLine[] = [];
  for (const row of followers) {
    if (row.audience !== "viewer") continue;
    if (usedLineIds.has(row.line_user_id)) continue;
    let note = "視聴者アカウントと結びついていません";
    let tiedToName: string | null = null;
    if (row.profile_id) {
      const other = names.get(row.profile_id);
      tiedToName = other || "別の会員";
      note = other
        ? `「${other}」に向いていますが、視聴者ではありません`
        : "視聴者以外の会員に向いています";
    }
    unlinked.push({
      lineUserId: row.line_user_id,
      displayName: row.display_name?.trim() || null,
      status: row.status,
      note,
      tiedToName,
    });
  }
  unlinked.sort((a, b) => (a.displayName || "").localeCompare(b.displayName || "", "ja"));

  return { rows, unlinked };
}
