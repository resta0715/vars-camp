import { randomBytes } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export async function findUserIdByEmail(email: string): Promise<string | null> {
  const admin = createAdminClient();
  const normalized = email.trim();
  if (!normalized) return null;

  const { data: profile } = await admin
    .from("profiles")
    .select("id")
    .ilike("email", normalized)
    .limit(1)
    .maybeSingle();
  if (profile?.id) return profile.id;

  let page = 1;
  while (page <= 10) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find(
      (user) => user.email?.toLowerCase() === normalized.toLowerCase()
    );
    if (hit) return hit.id;
    if (data.users.length < 200) break;
    page += 1;
  }

  return null;
}

export async function ensureAuthUserId(email: string, fullName: string): Promise<string> {
  const existingId = await findUserIdByEmail(email);
  if (existingId) return existingId;

  const admin = createAdminClient();
  const password = randomBytes(24).toString("base64url");
  const { data, error } = await admin.auth.admin.createUser({
    email: email.trim(),
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (error || !data.user) {
    throw new Error(error?.message || "ユーザー作成に失敗しました");
  }

  return data.user.id;
}
