import { InstructorAdminList } from "@/components/admin/instructor-admin-list";
import { mergePublicInstructor } from "@/lib/instructor-profile-view";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
// 承認でDBが更新されても、この一覧が古い未承認件数を出し続けないようにする
export const fetchCache = "force-no-store";

export default async function InstructorsPage() {
  const admin = createAdminClient();

  const [{ data: profiles }, pendingResult, seminarResult] = await Promise.all([
    admin
      .from("profiles")
      .select(
        "id, full_name, email, salon_name, salon_location, avatar_url, line_picture_url, is_public, name_public, strengths, created_at, line_user_id"
      )
      .eq("role", "instructor")
      .order("created_at", { ascending: false }),
    admin
      .from("instructor_application_submissions")
      .select("id, full_name, email, salon_location, avatar_url, strengths, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
    admin.from("seminars").select("instructor_id"),
  ]);

  const countById = new Map<string, number>();
  for (const seminar of seminarResult.data || []) {
    const instructorId = seminar.instructor_id as string | null;
    if (!instructorId) continue;
    countById.set(instructorId, (countById.get(instructorId) || 0) + 1);
  }

  const instructors = (profiles || []).map((profile) => {
    const view = mergePublicInstructor(profile);
    return {
      id: profile.id,
      href: `/admin/instructors/${profile.id}`,
      full_name: view.full_name,
      email: profile.email,
      salon_location: view.salon_location || view.salon_name,
      strengths: view.strengths,
      avatar_url: view.avatar_url,
      is_public: view.is_public,
      name_public: view.name_public,
      seminar_count: countById.get(profile.id) || 0,
      line_connected: Boolean(profile.line_user_id),
    };
  });

  const instructorEmails = new Set(
    (profiles || [])
      .map((profile) => (profile.email || "").trim().toLowerCase())
      .filter(Boolean)
  );
  const pendingApplications = (pendingResult.data || [])
    .filter((row) => {
      const email = ((row.email as string | null) || "").trim().toLowerCase();
      return !email || !instructorEmails.has(email);
    })
    .map((row) => ({
      id: row.id as string,
      full_name: (row.full_name as string | null) || null,
      email: (row.email as string | null) || null,
      salon_location: (row.salon_location as string | null) || null,
      avatar_url: (row.avatar_url as string | null) || null,
      strengths: (row.strengths as string | null) || null,
      created_at: row.created_at as string,
    }));

  return (
    <InstructorAdminList
      instructors={instructors}
      pendingApplications={pendingApplications}
      pendingError={pendingResult.error?.message || null}
    />
  );
}
