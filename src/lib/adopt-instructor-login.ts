import type { SupabaseClient, User } from "@supabase/supabase-js";
import { canAccessAdmin } from "@/lib/admin-access";
import { extractLineProfile } from "@/lib/line";
import { isVarsStaffAccount } from "@/lib/line-staff-menu";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  instructorLoginPath,
  instructorPanelPath,
  instructorRecoveryPath,
} from "@/lib/instructor-panel-path";

export { instructorLoginPath, instructorPanelPath, instructorRecoveryPath };

export type LineBoundProfile = {
  id: string;
  role: string | null;
  email: string | null;
  line_user_id: string | null;
};

export type InstructorLineBindInput = {
  currentUserId: string;
  currentRole: string | null;
  currentEmail: string | null;
  loginLineUserId: string | null;
  profilesWithLineId: LineBoundProfile[];
  followerProfileId: string | null;
  followerProfile: LineBoundProfile | null;
};

function isStaffOrAdmin(profile: { role?: string | null; email?: string | null }): boolean {
  return (
    profile.role === "admin" ||
    canAccessAdmin(profile.role, profile.email) ||
    isVarsStaffAccount(profile)
  );
}

function isInstructorAccount(profile: LineBoundProfile | null | undefined): profile is LineBoundProfile {
  return Boolean(profile && profile.role === "instructor" && !isStaffOrAdmin(profile));
}

export function normalizeEmail(value: string | null | undefined): string {
  return (value || "").trim().toLowerCase();
}

export type InstructorEmailMatchInput = {
  currentUserId: string;
  currentRole: string | null;
  currentEmail: string | null;
  loginEmail: string | null;
  instructorProfiles: LineBoundProfile[];
};

/**
 * ログイン中のメールが、講師プロフィールのメールと1人にだけ一致するとき、その講師IDを返す。
 * 名前は見ない。
 */
export function pickInstructorIdFromEmail(input: InstructorEmailMatchInput): string | null {
  if (input.currentRole === "instructor" || input.currentRole === "admin") return null;
  if (isStaffOrAdmin({ role: input.currentRole, email: input.currentEmail })) return null;

  const emails = new Set(
    [input.loginEmail, input.currentEmail].map(normalizeEmail).filter(Boolean)
  );
  if (emails.size === 0) return null;

  const candidateIds = new Set<string>();
  for (const row of input.instructorProfiles) {
    if (!isInstructorAccount(row)) continue;
    const email = normalizeEmail(row.email);
    if (email && emails.has(email)) candidateIds.add(row.id);
  }
  if (candidateIds.size !== 1) return null;

  const instructorId = Array.from(candidateIds)[0];
  if (!instructorId || instructorId === input.currentUserId) return null;
  return instructorId;
}

/**
 * LINEログインIDが、既存の講師プロフィールまたは公式LINEの結びから
 * 講師1人にだけ決まるとき、その講師IDを返す。名前は見ない。
 */
export function pickInstructorIdFromLineBind(input: InstructorLineBindInput): string | null {
  const loginLineUserId = input.loginLineUserId?.trim() || "";
  if (!loginLineUserId.startsWith("U") || loginLineUserId.length < 20) return null;
  if (input.currentRole === "instructor" || input.currentRole === "admin") return null;
  if (isStaffOrAdmin({ role: input.currentRole, email: input.currentEmail })) return null;

  const holders = input.profilesWithLineId.filter(
    (row) => row.line_user_id === loginLineUserId
  );
  if (holders.some((row) => isStaffOrAdmin(row))) return null;
  if (input.followerProfile && isStaffOrAdmin(input.followerProfile)) return null;

  const candidateIds = new Set<string>();
  for (const holder of holders) {
    if (isInstructorAccount(holder)) candidateIds.add(holder.id);
  }
  if (isInstructorAccount(input.followerProfile)) {
    candidateIds.add(input.followerProfile.id);
  }
  if (candidateIds.size !== 1) return null;

  const instructorId = Array.from(candidateIds)[0];
  if (!instructorId || instructorId === input.currentUserId) return null;

  const instructor =
    holders.find((row) => row.id === instructorId) ||
    (input.followerProfile?.id === instructorId ? input.followerProfile : null);
  if (!isInstructorAccount(instructor)) return null;
  if (instructor.line_user_id && instructor.line_user_id !== loginLineUserId) return null;

  if (holders.some((row) => row.id !== input.currentUserId && row.id !== instructorId)) {
    return null;
  }

  const followerProfileId = input.followerProfileId;
  if (followerProfileId && followerProfileId !== instructorId) return null;

  return instructorId;
}

async function instructorTargetFromId(
  instructorId: string
): Promise<{ instructorId: string; email: string } | null> {
  const admin = createAdminClient();
  const { data: instructor } = await admin
    .from("profiles")
    .select("id, role, email, line_user_id")
    .eq("id", instructorId)
    .maybeSingle();
  if (!instructor || instructor.role !== "instructor") return null;
  const email = typeof instructor.email === "string" ? instructor.email.trim() : "";
  if (!email) return null;
  return { instructorId, email };
}

async function findInstructorIdByLineBind(
  userId: string,
  profile: { role: string | null; email: string | null },
  loginLineUserId: string
): Promise<string | null> {
  const admin = createAdminClient();
  const [{ data: holders }, { data: follower }] = await Promise.all([
    admin
      .from("profiles")
      .select("id, role, email, line_user_id")
      .eq("line_user_id", loginLineUserId),
    admin
      .from("line_followers")
      .select("line_user_id, profile_id")
      .eq("line_user_id", loginLineUserId)
      .maybeSingle(),
  ]);

  let followerProfile: LineBoundProfile | null = null;
  const followerProfileId =
    typeof follower?.profile_id === "string" ? follower.profile_id : null;
  if (followerProfileId) {
    const { data } = await admin
      .from("profiles")
      .select("id, role, email, line_user_id")
      .eq("id", followerProfileId)
      .maybeSingle();
    followerProfile = (data as LineBoundProfile | null) ?? null;
  }

  return pickInstructorIdFromLineBind({
    currentUserId: userId,
    currentRole: profile.role,
    currentEmail: profile.email,
    loginLineUserId,
    profilesWithLineId: (holders || []) as LineBoundProfile[],
    followerProfileId,
    followerProfile,
  });
}

async function findInstructorIdByEmail(
  userId: string,
  profile: { role: string | null; email: string | null },
  loginEmail: string | null
): Promise<string | null> {
  const admin = createAdminClient();
  const { data: instructors } = await admin
    .from("profiles")
    .select("id, role, email, line_user_id")
    .eq("role", "instructor");

  return pickInstructorIdFromEmail({
    currentUserId: userId,
    currentRole: profile.role,
    currentEmail: profile.email,
    loginEmail,
    instructorProfiles: (instructors || []) as LineBoundProfile[],
  });
}

export async function findInstructorLoginTarget(
  userId: string,
  user?: User | null
): Promise<{ instructorId: string; email: string } | null> {
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id, role, email, line_user_id")
    .eq("id", userId)
    .maybeSingle();
  if (!profile) return null;

  const current = {
    role: (profile.role as string | null) ?? null,
    email: (profile.email as string | null) ?? null,
  };

  const loginLineUserId = user ? extractLineProfile(user).lineUserId : null;
  if (loginLineUserId) {
    const instructorId = await findInstructorIdByLineBind(userId, current, loginLineUserId);
    if (instructorId) return instructorTargetFromId(instructorId);
  }

  const loginEmail = typeof user?.email === "string" ? user.email : current.email;
  const instructorId = await findInstructorIdByEmail(userId, current, loginEmail);
  if (!instructorId) return null;
  return instructorTargetFromId(instructorId);
}

export async function swapSessionToInstructor(
  supabase: SupabaseClient,
  email: string
): Promise<boolean> {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  const tokenHash = data?.properties?.hashed_token;
  if (error || !tokenHash) {
    console.error("[adopt instructor]", error?.message || "login link missing");
    return false;
  }
  const verified = await supabase.auth.verifyOtp({
    type: "email",
    token_hash: tokenHash,
  });
  if (verified.error) {
    console.error("[adopt instructor]", verified.error.message);
    return false;
  }
  return true;
}

export function instructorHomePath(role: string | null | undefined, redirect: string): string {
  if (role !== "instructor") return redirect;
  if (redirect === "/dashboard" || redirect.startsWith("/dashboard?")) return "/instructor";
  return redirect;
}
