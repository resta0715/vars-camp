import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { extractLineProfile, inferAuthProvider } from "@/lib/line";
import { shouldBindLoginToFollower } from "@/lib/line-apply-link";
import { bindOfficialLineWithoutMenuChange } from "@/lib/line-followers";
import { roleUsesInstructorMenu, syncLineMenuByProfile } from "@/lib/line-menu";

export async function syncViewerAuthProfile(user: User): Promise<void> {
  const line = extractLineProfile(user);
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select(
      "id, email, full_name, avatar_url, line_user_id, line_display_name, auth_provider, role"
    )
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) return;

  const patch: Record<string, unknown> = {};
  const provider = inferAuthProvider(user);
  if (!profile.auth_provider) {
    patch.auth_provider = provider;
  }

  if (line.displayName && profile.line_display_name !== line.displayName) {
    patch.line_display_name = line.displayName;
  }
  if (line.picture) {
    patch.line_picture_url = line.picture;
  }
  if (line.email && !profile.email) {
    patch.email = line.email;
  }
  if (line.displayName && !profile.full_name?.trim()) {
    patch.full_name = line.displayName;
  }
  if (line.picture && !profile.avatar_url) {
    patch.avatar_url = line.picture;
  }

  if (Object.keys(patch).length > 0) {
    const { error } = await admin.from("profiles").update(patch).eq("id", user.id);
    if (error) {
      console.error("[auth profile sync]", error.message);
    }
  }

  if (!line.lineUserId) return;

  const { data: follower, error: followerError } = await admin
    .from("line_followers")
    .select("line_user_id")
    .eq("line_user_id", line.lineUserId)
    .maybeSingle();
  if (followerError) {
    console.error("[line login match]", followerError.message);
    return;
  }

  const followerLineUserId =
    typeof follower?.line_user_id === "string" ? follower.line_user_id : null;
  if (
    !shouldBindLoginToFollower({
      loginLineUserId: line.lineUserId,
      followerLineUserId,
    })
  ) {
    return;
  }

  try {
    const bound = await bindOfficialLineWithoutMenuChange({
      lineUserId: line.lineUserId,
      profileId: user.id,
    });
    if (bound.ok && bound.changed && roleUsesInstructorMenu(bound.role)) {
      await syncLineMenuByProfile(user.id);
    }
  } catch (error) {
    console.error("[line login match]", error instanceof Error ? error.message : "failed");
  }
}

/** 互換。返すのは LINE ログインのユーザーID。公式LINEの友だちIDとは限らない。 */
export async function syncLineUserId(user: User): Promise<string | null> {
  await syncViewerAuthProfile(user);
  return extractLineProfile(user).lineUserId;
}

export function needsSalonProfile(profile: {
  role?: string | null;
  full_name?: string | null;
  salon_name?: string | null;
  phone?: string | null;
}): boolean {
  if (profile.role === "admin" || profile.role === "instructor") return false;
  return !profile.full_name?.trim() || !profile.salon_name?.trim() || !profile.phone?.trim();
}
