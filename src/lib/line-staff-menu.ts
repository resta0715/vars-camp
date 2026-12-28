import { ADMIN_DEV_EMAILS } from "@/lib/admin-access";
import { createAdminClient } from "@/lib/supabase/admin";
import type { LineAudience } from "@/lib/line";
import { lineMenuFromRole, setFollowerLineMenu } from "@/lib/line-menu";

/** 未設定のあいだは、VARS運営の公式LINEを美容師メニューにする。管理画面の「戻す」で切れる。 */
export const VARS_STAFF_VIEWER_MENU_DEFAULT = true;

export const STAFF_VIEWER_MENU_KEY = "staff_viewer_menu";

/**
 * 公式LINEの表示名で指定したVARS運営。サイトの role は見ない。
 * 戻すときは講師メニュー。scripts/set-vars-staff-line-menu.mjs と同じ綴り。
 */
export const NAMED_STAFF_DISPLAY_NAMES = [
  "takashi hachiya",
  "大塚 保貴",
  "細田幸来",
  "野口博康",
  "高橋一浩",
  "湯澤宏紀",
  "Hideo Mizusawa",
  "Mizu",
] as const;

const NAMED_STAFF_DENY = new Set(["Sakaguchi.", "Yoshie Tobiyama", "大場祐介", "みず"]);
const NAMED_STAFF_PROTECT = new Set(["上田 友也", "うべ", "山野井 信夫", "山野井優成", "みず"]);

/** 表示名が変わっても戻せるよう、LINEのユーザーIDをサーバー側だけに置く。 */
export const NAMED_STAFF_IDS_KEY = "named_staff_line_user_ids";

export function isVarsStaffAccount(profile: {
  role?: string | null;
  email?: string | null;
}): boolean {
  if (profile.role === "admin") return true;
  const email = (profile.email || "").trim().toLowerCase();
  if (!email) return false;
  return ADMIN_DEV_EMAILS.some((item) => item.toLowerCase() === email);
}

export async function isStaffViewerMenuOn(): Promise<boolean> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("line_settings")
      .select("value")
      .eq("key", STAFF_VIEWER_MENU_KEY)
      .maybeSingle();
    const value = data?.value?.trim();
    if (value === "0") return false;
    if (value === "1") return true;
  } catch (error) {
    console.error(
      "[line staff menu]",
      error instanceof Error ? error.message : "setting"
    );
  }
  return VARS_STAFF_VIEWER_MENU_DEFAULT;
}

/** 運営の一時メニューを優先し、それ以外はサイト権限どおり。 */
export async function lineMenuForAccount(profile: {
  role?: string | null;
  email?: string | null;
} | null | undefined): Promise<LineAudience | null> {
  if (!profile) return null;
  if (isVarsStaffAccount(profile) && (await isStaffViewerMenuOn())) return "viewer";
  return lineMenuFromRole(profile.role);
}

export type VarsStaffMenuPerson = {
  name: string;
  role: string | null;
  linked: boolean;
  lineUserIds: string[];
  /** 表示名セット。戻すときはサイト権限ではなく講師メニュー。 */
  namedStaff?: boolean;
};

function parseNamedStaffLineUserIds(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    const raw = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object"
        ? Object.values(parsed as Record<string, unknown>)
        : [];
    return raw.filter((id): id is string => typeof id === "string" && id.startsWith("U"));
  } catch {
    return [];
  }
}

async function loadNamedStaffLineUserIds(): Promise<string[]> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("line_settings")
      .select("value")
      .eq("key", NAMED_STAFF_IDS_KEY)
      .maybeSingle();
    return parseNamedStaffLineUserIds(data?.value);
  } catch {
    return [];
  }
}

async function saveNamedStaffLineUserIds(
  people: { name: string; lineUserIds: string[] }[]
): Promise<void> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("line_settings")
    .select("value")
    .eq("key", NAMED_STAFF_IDS_KEY)
    .maybeSingle();
  const map: Record<string, string> = {};
  try {
    const parsed = JSON.parse(data?.value || "{}") as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      for (const name of NAMED_STAFF_DISPLAY_NAMES) {
        const id = (parsed as Record<string, unknown>)[name];
        if (typeof id === "string" && id.startsWith("U")) map[name] = id;
      }
    }
  } catch {
    /* 既存の対応が読めなければ、今回の表示名だけで埋め直す */
  }
  for (const person of people) {
    if (!(NAMED_STAFF_DISPLAY_NAMES as readonly string[]).includes(person.name)) continue;
    const id = person.lineUserIds.find((item) => item.startsWith("U"));
    if (id) map[person.name] = id;
  }
  if (Object.keys(map).length === 0) return;
  const { error } = await admin.from("line_settings").upsert(
    {
      key: NAMED_STAFF_IDS_KEY,
      value: JSON.stringify(map),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );
  if (error) console.error("[line staff menu] named ids");
}

function staffLabel(profile: {
  full_name?: string | null;
  line_display_name?: string | null;
}): string {
  return (
    profile.line_display_name?.trim() ||
    profile.full_name?.trim() ||
    "名前未設定"
  );
}

export async function listVarsStaffMenuPeople(): Promise<VarsStaffMenuPerson[]> {
  const admin = createAdminClient();
  const { data: profiles, error } = await admin
    .from("profiles")
    .select("id, full_name, line_display_name, role, email, line_user_id");
  if (error) throw new Error(error.message);

  const staff = (profiles || []).filter((row) =>
    isVarsStaffAccount({
      role: row.role as string | null,
      email: row.email as string | null,
    })
  );
  const ids = staff.map((row) => row.id as string);
  const { data: followers, error: followerError } = ids.length
    ? await admin
        .from("line_followers")
        .select("line_user_id, display_name, profile_id")
        .in("profile_id", ids)
    : { data: [], error: null };
  if (followerError) throw new Error(followerError.message);

  const emailStaff = staff.map((row) => {
    const linkedFollowers = (followers || []).filter((item) => item.profile_id === row.id);
    const lineUserIds = new Set<string>();
    if (typeof row.line_user_id === "string" && row.line_user_id.startsWith("U")) {
      lineUserIds.add(row.line_user_id);
    }
    for (const follower of linkedFollowers) {
      if (typeof follower.line_user_id === "string" && follower.line_user_id.startsWith("U")) {
        lineUserIds.add(follower.line_user_id);
      }
    }
    const followerName = linkedFollowers.find((item) => item.display_name)?.display_name;
    return {
      name: (typeof followerName === "string" && followerName.trim()) || staffLabel(row),
      role: (row.role as string | null) ?? null,
      linked: lineUserIds.size > 0,
      lineUserIds: Array.from(lineUserIds),
    };
  });

  const seen = new Set(emailStaff.flatMap((person) => person.lineUserIds));
  const named = await listNamedStaffMenuPeople(seen);
  return [...emailStaff, ...named];
}

function blockedStaffDisplayName(name: string | null | undefined): boolean {
  if (!name) return true;
  return NAMED_STAFF_DENY.has(name) || NAMED_STAFF_PROTECT.has(name);
}

async function listNamedStaffMenuPeople(seen: Set<string>): Promise<VarsStaffMenuPerson[]> {
  try {
    const admin = createAdminClient();
    const storedIds = await loadNamedStaffLineUserIds();
    const { data: byName, error: nameError } = await admin
      .from("line_followers")
      .select("line_user_id, display_name, status")
      .in("display_name", [...NAMED_STAFF_DISPLAY_NAMES]);
    if (nameError) throw new Error(nameError.message);
    const { data: byId, error: idError } = storedIds.length
      ? await admin
          .from("line_followers")
          .select("line_user_id, display_name, status")
          .in("line_user_id", storedIds)
      : { data: [], error: null };
    if (idError) throw new Error(idError.message);

    const rows = new Map<string, { line_user_id: string; display_name: string | null; status: string | null }>();
    for (const row of [...(byName || []), ...(byId || [])]) {
      if (typeof row.line_user_id !== "string" || !row.line_user_id.startsWith("U")) continue;
      if (seen.has(row.line_user_id) || rows.has(row.line_user_id)) continue;
      const displayName = typeof row.display_name === "string" ? row.display_name : null;
      if (blockedStaffDisplayName(displayName)) continue;
      const allowed =
        (displayName &&
          (NAMED_STAFF_DISPLAY_NAMES as readonly string[]).includes(displayName)) ||
        storedIds.includes(row.line_user_id);
      if (!allowed) continue;
      rows.set(row.line_user_id, {
        line_user_id: row.line_user_id,
        display_name: displayName,
        status: (row.status as string | null) ?? null,
      });
    }

    return Array.from(rows.values()).map((row) => ({
      name: row.display_name || "名前未設定",
      role: null,
      linked: row.status !== "unfollowed",
      lineUserIds: row.status === "unfollowed" ? [] : [row.line_user_id],
      namedStaff: true,
    }));
  } catch (error) {
    console.error(
      "[line staff menu] named",
      error instanceof Error ? error.message : "named"
    );
    return [];
  }
}

function redactLineError(error?: string): string | undefined {
  if (!error) return undefined;
  return error.replace(/U[0-9a-f]{20,}/gi, "[line-user]").slice(0, 180);
}

export async function applyVarsStaffLineMenu(mode: "viewer" | "restore"): Promise<{
  enabled: boolean;
  switched: { name: string; ok: boolean; error?: string }[];
  skipped: { name: string; reason: string }[];
}> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { error: settingError } = await admin.from("line_settings").upsert(
    {
      key: STAFF_VIEWER_MENU_KEY,
      value: mode === "viewer" ? "1" : "0",
      updated_at: now,
    },
    { onConflict: "key" }
  );
  if (settingError) throw new Error(settingError.message);

  const people = await listVarsStaffMenuPeople();
  const switched: { name: string; ok: boolean; error?: string }[] = [];
  const skipped: { name: string; reason: string }[] = [];

  for (const person of people) {
    if (!person.linked) {
      skipped.push({ name: person.name, reason: "公式LINEが未連携です" });
      continue;
    }
    const audience: LineAudience =
      mode === "viewer"
        ? "viewer"
        : person.namedStaff
          ? "instructor"
          : lineMenuFromRole(person.role);
    for (const lineUserId of person.lineUserIds) {
      const linked = await setFollowerLineMenu(lineUserId, audience);
      switched.push({
        name: person.name,
        ok: linked.ok,
        error: linked.ok ? undefined : redactLineError(linked.error),
      });
    }
  }

  const namedPeople = people.filter((person) => person.namedStaff && person.lineUserIds.length > 0);
  if (namedPeople.length > 0) {
    await saveNamedStaffLineUserIds(namedPeople);
  }

  return { enabled: mode === "viewer", switched, skipped };
}
