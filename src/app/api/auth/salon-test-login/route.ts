import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  SALON_TEST_EMAIL,
  SALON_TEST_ID,
  SALON_TEST_NAME,
  SALON_TEST_PASS,
  SALON_TEST_PASSWORD,
  SALON_TEST_ROLE,
  SALON_TEST_SALON_NAME,
} from "@/lib/salon-test-account";

export const runtime = "nodejs";

function hasAdminEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

async function findUserByEmail(
  admin: ReturnType<typeof createAdminClient>,
  email: string
) {
  let page = 1;
  while (page <= 10) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((user) => user.email?.toLowerCase() === email.toLowerCase());
    if (hit) return hit;
    if (data.users.length < 200) break;
    page += 1;
  }
  return null;
}

async function ensureSalonTestUser() {
  if (!hasAdminEnv()) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY が未設定です");
  }

  const admin = createAdminClient();
  let user = await findUserByEmail(admin, SALON_TEST_EMAIL);

  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email: SALON_TEST_EMAIL,
      password: SALON_TEST_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: SALON_TEST_NAME },
    });
    if (error) throw error;
    user = data.user;
  } else {
    const { error } = await admin.auth.admin.updateUserById(user.id, {
      password: SALON_TEST_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: SALON_TEST_NAME },
    });
    if (error) throw error;
  }

  if (!user) {
    throw new Error("テストユーザーを作成できませんでした");
  }

  const { error: profileError } = await admin
    .from("profiles")
    .update({
      role: SALON_TEST_ROLE,
      full_name: SALON_TEST_NAME,
      salon_name: SALON_TEST_SALON_NAME,
      email: SALON_TEST_EMAIL,
    })
    .eq("id", user.id);

  if (profileError) {
    throw new Error(profileError.message);
  }

  return user.id;
}

export async function POST(request: NextRequest) {
  const { id, password } = await request.json();

  if (id !== SALON_TEST_ID || password !== SALON_TEST_PASS) {
    return NextResponse.json({ error: "IDまたはパスワードが違います" }, { status: 401 });
  }

  try {
    const userId = await ensureSalonTestUser();
    return NextResponse.json({
      success: true,
      userId,
      email: SALON_TEST_EMAIL,
      password: SALON_TEST_PASSWORD,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    return NextResponse.json(
      { error: `テストユーザー準備に失敗しました: ${message}` },
      { status: 500 }
    );
  }
}
