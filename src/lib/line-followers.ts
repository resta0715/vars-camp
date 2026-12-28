import { createAdminClient } from "@/lib/supabase/admin";
import { fetchLineBotProfile, type LineAudience } from "@/lib/line";
import { submissionLineUserId } from "@/lib/line-apply-link";
import { isVarsStaffAccount, isStaffViewerMenuOn, lineMenuForAccount } from "@/lib/line-staff-menu";

export type LineFollowerStatus = "followed" | "unfollowed";

export async function recordLineFollowerEvent(input: {
  lineUserId: string;
  status: LineFollowerStatus;
  at?: Date;
  audience?: LineAudience;
}): Promise<void> {
  const lineUserId = input.lineUserId.trim();
  if (!lineUserId.startsWith("U") || lineUserId.length < 20) return;
  const audience = input.audience || "viewer";

  const admin = createAdminClient();
  const at = (input.at ?? new Date()).toISOString();
  const [{ data: existing }, { data: profile }, botProfile] = await Promise.all([
    admin
      .from("line_followers")
      .select("followed_at, profile_id, display_name, picture_url, language, audience")
      .eq("line_user_id", lineUserId)
      .maybeSingle(),
    admin.from("profiles").select("id, role, email").eq("line_user_id", lineUserId).maybeSingle(),
    input.status === "followed" ? fetchLineBotProfile(lineUserId, "viewer") : Promise.resolve(null),
  ]);
  const staffAccount = profile
    ? {
        role: profile.role as string | null,
        email: profile.email as string | null,
      }
    : null;
  const staffOnViewerMenu = Boolean(
    staffAccount && isVarsStaffAccount(staffAccount) && (await isStaffViewerMenuOn())
  );
  const audienceFromRole =
    !staffOnViewerMenu &&
    (profile?.role === "instructor" || profile?.role === "admin")
      ? "instructor"
      : null;
  const resolvedAudience: LineAudience = staffOnViewerMenu
    ? "viewer"
    : audienceFromRole ||
      (existing?.audience === "instructor" || existing?.audience === "viewer"
        ? (existing.audience as LineAudience)
        : audience);

  let profileId = profile?.id || existing?.profile_id || null;
  if (!profileId && resolvedAudience === "instructor" && botProfile?.displayName) {
    const { data: instructors } = await admin
      .from("profiles")
      .select("id")
      .eq("role", "instructor")
      .eq("full_name", botProfile.displayName)
      .limit(2);
    if (instructors?.length === 1) {
      profileId = instructors[0].id as string;
    }
  }

  const followed =
    input.status === "followed"
      ? {
          status: "followed" as const,
          unfollowed_at: null,
          followed_at: existing?.followed_at || at,
        }
      : {
          status: "unfollowed" as const,
          unfollowed_at: at,
          followed_at: existing?.followed_at || at,
        };

  const { error } = await admin.from("line_followers").upsert(
    {
      line_user_id: lineUserId,
      audience: resolvedAudience,
      display_name: botProfile?.displayName || existing?.display_name || null,
      picture_url: botProfile?.pictureUrl || existing?.picture_url || null,
      language: botProfile?.language || existing?.language || null,
      ...followed,
      last_event_at: at,
      profile_id: profileId,
      updated_at: at,
    },
    { onConflict: "line_user_id" }
  );

  if (error) {
    console.error("[line follower]", error.message);
  }

  const menuChanged =
    input.status === "followed" && existing?.audience !== resolvedAudience;
  if (menuChanged || (input.status === "followed" && !existing)) {
    try {
      const { setFollowerLineMenu } = await import("@/lib/line-menu");
      await setFollowerLineMenu(lineUserId, resolvedAudience);
    } catch (menuError) {
      console.error("[line menu sync]", menuError);
    }
  }
}

function preferInstructorAudience(
  roleMenu: LineAudience,
  requested: LineAudience | undefined,
  existing: LineAudience | null | undefined
): LineAudience {
  if (roleMenu === "instructor" || requested === "instructor" || existing === "instructor") {
    return "instructor";
  }
  return "viewer";
}

export async function linkLineFollowerToProfile(
  lineUserId: string,
  profileId: string,
  audience: LineAudience = "viewer",
  forceAudience?: LineAudience
): Promise<void> {
  const id = lineUserId.trim();
  if (!id.startsWith("U") || id.length < 20) return;

  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { data: existing } = await admin
    .from("line_followers")
    .select("line_user_id, audience")
    .eq("line_user_id", id)
    .maybeSingle();

  const { data: profile } = await admin
    .from("profiles")
    .select("role, email")
    .eq("id", profileId)
    .maybeSingle();
  const { lineMenuFromRole } = await import("@/lib/line-menu");
  const account = profile
    ? {
        role: profile.role as string | null,
        email: profile.email as string | null,
      }
    : null;
  const accountMenu = await lineMenuForAccount(account);
  const roleMenu = accountMenu || lineMenuFromRole(profile?.role as string | null);
  const existingAudience =
    existing?.audience === "instructor" || existing?.audience === "viewer"
      ? (existing.audience as LineAudience)
      : null;
  const keepViewerForStaff = Boolean(
    !forceAudience && account && accountMenu === "viewer" && isVarsStaffAccount(account)
  );
  const menu = forceAudience
    ? forceAudience
    : keepViewerForStaff
      ? "viewer"
      : preferInstructorAudience(roleMenu, audience, existingAudience);

  if (existing) {
    const { error } = await admin
      .from("line_followers")
      .update({ profile_id: profileId, audience: menu, updated_at: now })
      .eq("line_user_id", id);
    if (error) console.error("[line follower link]", error.message);
    try {
      const { setFollowerLineMenu } = await import("@/lib/line-menu");
      await setFollowerLineMenu(id, menu);
    } catch (menuError) {
      console.error("[line menu sync]", menuError);
    }
    return;
  }

  const { error } = await admin.from("line_followers").insert({
    line_user_id: id,
    audience: menu,
    status: "followed",
    profile_id: profileId,
    followed_at: now,
    last_event_at: now,
    updated_at: now,
  });
  if (error) console.error("[line follower link]", error.message);
  try {
    const { setFollowerLineMenu } = await import("@/lib/line-menu");
    await setFollowerLineMenu(id, menu);
  } catch (menuError) {
    console.error("[line menu sync]", menuError);
  }
}

export async function attachLineUserToProfile(input: {
  lineUserId: string;
  profileId: string;
  displayName?: string | null;
  pictureUrl?: string | null;
  overwrite?: boolean;
  /** 視聴者を結ぶときは viewer を渡し、講師メニューへ上げない */
  forceAudience?: LineAudience;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const id = input.lineUserId.trim();
  if (!id.startsWith("U") || id.length < 20) {
    return { ok: false, error: "LINEの固有IDが不正です" };
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id, role, email, line_user_id, line_display_name, line_picture_url")
    .eq("id", input.profileId)
    .maybeSingle();

  if (!profile) {
    return { ok: false, error: "プロフィールが見つかりません" };
  }

  const { data: holders } = await admin
    .from("profiles")
    .select("id, role")
    .eq("line_user_id", id);
  const others = (holders || []).filter((row) => row.id !== input.profileId);

  if (others.length > 0 && !input.overwrite) {
    const blocking = others.find(
      (row) => row.role === "instructor" || row.role === "admin"
    );
    if (blocking) {
      return { ok: false, error: "このLINEは別の会員に既に結びついています" };
    }
  }

  if (others.length > 0) {
    const { error: clearError } = await admin
      .from("profiles")
      .update({ line_user_id: null, updated_at: new Date().toISOString() })
      .in(
        "id",
        others.map((row) => row.id as string)
      );
    if (clearError) {
      return { ok: false, error: clearError.message };
    }
  }

  const accountMenu = await lineMenuForAccount({
    role: profile.role as string | null,
    email: profile.email as string | null,
  });
  const { lineMenuFromRole } = await import("@/lib/line-menu");
  const audience =
    input.forceAudience ?? accountMenu ?? lineMenuFromRole(profile.role as string | null);
  const patch: Record<string, unknown> = {
    line_user_id: id,
    updated_at: new Date().toISOString(),
  };
  if (input.displayName && !profile.line_display_name) {
    patch.line_display_name = input.displayName;
  }
  if (input.pictureUrl && !profile.line_picture_url) {
    patch.line_picture_url = input.pictureUrl;
  }

  const { error } = await admin.from("profiles").update(patch).eq("id", input.profileId);
  if (error) {
    return { ok: false, error: error.message };
  }

  await linkLineFollowerToProfile(id, input.profileId, audience, input.forceAudience);
  return { ok: true };
}

/**
 * 印付きページを開いたログイン本人と、公式LINEを結ぶ。
 * 承認前は audience もリッチメニューも変えない。講師メニューへの切り替えは承認後。
 * 別のプロフィールが既に持っているIDは奪わない。
 */
export async function bindOfficialLineWithoutMenuChange(input: {
  lineUserId: string;
  profileId: string;
}): Promise<
  | { ok: true; role: string | null; changed: boolean }
  | { ok: false; error: string }
> {
  const id = submissionLineUserId(input.lineUserId);
  if (!id) {
    return { ok: false, error: "LINEの固有IDが不正です" };
  }

  const admin = createAdminClient();
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id, role, line_user_id")
    .eq("id", input.profileId)
    .maybeSingle();
  if (profileError) return { ok: false, error: profileError.message };
  if (!profile) {
    return { ok: false, error: "プロフィールが見つかりません" };
  }

  const role = (profile.role as string | null) ?? null;
  const currentLine =
    typeof profile.line_user_id === "string" ? profile.line_user_id : null;
  if (currentLine && currentLine !== id) {
    return { ok: false, error: "このアカウントは別のLINEと結びついています" };
  }

  const { data: holders, error: holdersError } = await admin
    .from("profiles")
    .select("id")
    .eq("line_user_id", id);
  if (holdersError) return { ok: false, error: holdersError.message };
  const others = (holders || []).filter((row) => row.id !== input.profileId);
  if (others.length > 0) {
    return { ok: false, error: "このLINEは別の会員に既に結びついています" };
  }

  const { data: follower, error: followerError } = await admin
    .from("line_followers")
    .select("line_user_id, profile_id")
    .eq("line_user_id", id)
    .maybeSingle();
  if (followerError) return { ok: false, error: followerError.message };

  if (follower?.profile_id && follower.profile_id !== input.profileId) {
    return { ok: false, error: "このLINEは別の会員に既に結びついています" };
  }

  const now = new Date().toISOString();
  const profileChanged = currentLine !== id;
  if (profileChanged) {
    const { error } = await admin
      .from("profiles")
      .update({ line_user_id: id, updated_at: now })
      .eq("id", input.profileId);
    if (error) return { ok: false, error: error.message };
  }

  if (follower) {
    if (follower.profile_id === input.profileId) {
      return { ok: true, role, changed: profileChanged };
    }
    const { error } = await admin
      .from("line_followers")
      .update({ profile_id: input.profileId, updated_at: now })
      .eq("line_user_id", id);
    if (error) return { ok: false, error: error.message };
    return { ok: true, role, changed: true };
  }

  const { error } = await admin.from("line_followers").insert({
    line_user_id: id,
    audience: "viewer",
    status: "followed",
    profile_id: input.profileId,
    followed_at: now,
    last_event_at: now,
    updated_at: now,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, role, changed: true };
}
