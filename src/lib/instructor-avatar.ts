import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchApprovedApplicationsByEmail } from "@/lib/instructor-profile-view";

export function pickInstructorAvatarUrl(
  ...candidates: Array<string | null | undefined>
): string | null {
  for (const value of candidates) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return null;
}

export async function fetchApprovedApplicationAvatarsByEmail(
  supabase: SupabaseClient,
  emails: Array<string | null | undefined>
): Promise<Map<string, string>> {
  const applications = await fetchApprovedApplicationsByEmail(supabase, emails);
  const avatars = new Map<string, string>();
  applications.forEach((row, email) => {
    const url = row.avatar_url?.trim();
    if (url) avatars.set(email, url);
  });
  return avatars;
}
