import { createAdminClient } from "@/lib/supabase/admin";
import { lineChannelAccessToken, type LineAudience } from "@/lib/line";

export function lineMenuFromRole(role?: string | null): LineAudience {
  return role === "instructor" || role === "admin" ? "instructor" : "viewer";
}

/** 承認済みの講師・管理者だけ、役割に合わせてメニューを切り替える。 */
export function roleUsesInstructorMenu(role?: string | null): boolean {
  return lineMenuFromRole(role) === "instructor";
}

export async function getRichMenuId(audience: LineAudience): Promise<string | null> {
  const envKey =
    audience === "instructor"
      ? process.env.LINE_RICHMENU_INSTRUCTOR_ID
      : process.env.LINE_RICHMENU_VIEWER_ID;
  if (envKey?.trim()) return envKey.trim();

  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("line_settings")
      .select("value")
      .eq("key", audience === "instructor" ? "richmenu_instructor" : "richmenu_viewer")
      .maybeSingle();
    return data?.value?.trim() || null;
  } catch {
    return null;
  }
}

export async function saveRichMenuId(audience: LineAudience, richMenuId: string): Promise<void> {
  const admin = createAdminClient();
  const key = audience === "instructor" ? "richmenu_instructor" : "richmenu_viewer";
  const { error } = await admin.from("line_settings").upsert(
    { key, value: richMenuId, updated_at: new Date().toISOString() },
    { onConflict: "key" }
  );
  if (error) throw new Error(error.message);
}

async function lineApi(
  path: string,
  init: RequestInit & { dataApi?: boolean } = {}
): Promise<{ ok: boolean; status: number; body: string }> {
  const token = lineChannelAccessToken("viewer");
  if (!token) return { ok: false, status: 0, body: "LINE_CHANNEL_ACCESS_TOKEN がありません" };
  const host = init.dataApi ? "https://api-data.line.me" : "https://api.line.me";
  const { dataApi: _ignored, ...rest } = init;
  const response = await fetch(`${host}${path}`, {
    ...rest,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(rest.headers || {}),
    },
  });
  const body = await response.text();
  return { ok: response.ok, status: response.status, body };
}

export async function linkRichMenuToUser(
  lineUserId: string,
  audience: LineAudience
): Promise<{ ok: boolean; error?: string }> {
  const menuId = await getRichMenuId(audience);
  if (!menuId) {
    return { ok: false, error: `${audience} のリッチメニューIDが未登録です` };
  }
  const result = await lineApi(
    `/v2/bot/user/${encodeURIComponent(lineUserId)}/richmenu/${encodeURIComponent(menuId)}`,
    { method: "POST" }
  );
  if (!result.ok) return { ok: false, error: result.body || `LINE ${result.status}` };
  return { ok: true };
}

export async function setDefaultRichMenu(audience: LineAudience = "viewer"): Promise<{
  ok: boolean;
  error?: string;
}> {
  const menuId = await getRichMenuId(audience);
  if (!menuId) return { ok: false, error: "デフォルト用リッチメニューIDがありません" };
  const result = await lineApi(`/v2/bot/user/all/richmenu/${encodeURIComponent(menuId)}`, {
    method: "POST",
  });
  if (!result.ok) return { ok: false, error: result.body || `LINE ${result.status}` };
  return { ok: true };
}

export async function setFollowerLineMenu(
  lineUserId: string,
  audience: LineAudience
): Promise<{ ok: boolean; error?: string }> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  await admin
    .from("line_followers")
    .update({ audience, updated_at: now })
    .eq("line_user_id", lineUserId);

  const linked = await linkRichMenuToUser(lineUserId, audience);
  if (!linked.ok) {
    console.error("[line menu]", audience, linked.error);
  }
  return linked;
}

export async function syncLineMenuByProfile(profileId: string): Promise<void> {
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id, role, email, line_user_id")
    .eq("id", profileId)
    .maybeSingle();
  if (!profile?.line_user_id) return;
  const { lineMenuForAccount } = await import("@/lib/line-staff-menu");
  const audience =
    (await lineMenuForAccount({
      role: profile.role as string | null,
      email: profile.email as string | null,
    })) || "viewer";
  await setFollowerLineMenu(profile.line_user_id as string, audience);
}
