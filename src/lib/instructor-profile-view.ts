import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  industryLinksToIndustries,
  normalizeIndustryLinks,
  parseIndustryLinksFromProfile,
} from "@/lib/instructor-application";
import type { IndustryLink } from "@/types/database";

export const APPLICATION_PUBLIC_SELECT =
  "email, full_name, avatar_url, salon_name, salon_location, industries, industry_links, website_urls, website_url, strengths, training_topics, work_description, status, created_at";

export const APPLICATION_ADMIN_SELECT = `${APPLICATION_PUBLIC_SELECT}, phone, interest_level, preferred_time_slot, qa_preference, delivery_preference, archive_permission, lecture_frequency, contact_preference, line_intro_ok, application_notes`;

export type ApplicationSnapshot = {
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  salon_name: string | null;
  salon_location: string | null;
  industries: string[] | null;
  industry_links: IndustryLink[] | null;
  website_urls: string[] | null;
  website_url: string | null;
  strengths: string | null;
  training_topics: string | null;
  work_description: string | null;
  phone?: string | null;
  interest_level?: string | null;
  preferred_time_slot?: string | null;
  qa_preference?: string | null;
  delivery_preference?: string | null;
  archive_permission?: string | null;
  lecture_frequency?: string | null;
  contact_preference?: string | null;
  line_intro_ok?: boolean | null;
  application_notes?: string | null;
  status?: string | null;
  created_at?: string | null;
};

export type InstructorPublicView = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  salon_location: string | null;
  salon_name: string | null;
  industries: string[];
  industry_links: IndustryLink[];
  strengths: string | null;
  training_topics: string | null;
  work_description: string | null;
  bio: string | null;
  is_public: boolean;
  name_public: boolean;
};

/** 未設定は出す（default true）。明示的に false のときだけ隠す。 */
export function isInstructorNamePublic(
  namePublic: boolean | null | undefined
): boolean {
  return namePublic !== false;
}

/** 公開面に出す氏名。非公開なら null（「非公開」などの代替文言は出さない）。 */
export function publicInstructorName(
  fullName: string | null | undefined,
  namePublic: boolean | null | undefined
): string | null {
  if (!isInstructorNamePublic(namePublic)) return null;
  return pickText(fullName);
}

/** クライアントへ渡す前に氏名を消す。HTML / RSC ペイロードから名前が漏れないようにする。 */
export function redactPublicInstructorName<
  T extends { full_name?: string | null; name_public?: boolean | null },
>(profile: T): T {
  return {
    ...profile,
    full_name: publicInstructorName(profile.full_name, profile.name_public),
  };
}

function pickText(
  ...values: Array<string | null | undefined>
): string | null {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return null;
}

export function mergePublicInstructor(
  profile: {
    id: string;
    full_name?: string | null;
    avatar_url?: string | null;
    line_picture_url?: string | null;
    salon_location?: string | null;
    salon_name?: string | null;
    industries?: string[] | null;
    industry_links?: IndustryLink[] | null;
    website_urls?: string[] | null;
    website_url?: string | null;
    strengths?: string | null;
    training_topics?: string | null;
    work_description?: string | null;
    bio?: string | null;
    is_public?: boolean | null;
    name_public?: boolean | null;
  },
  application?: ApplicationSnapshot | null
): InstructorPublicView {
  const industryLinks = normalizeIndustryLinks(
    parseIndustryLinksFromProfile({
      industry_links:
        profile.industry_links?.length
          ? profile.industry_links
          : application?.industry_links,
      industries:
        profile.industries?.length ? profile.industries : application?.industries,
      website_urls:
        profile.website_urls?.length
          ? profile.website_urls
          : application?.website_urls,
      website_url: profile.website_url || application?.website_url,
    })
  );

  return {
    id: profile.id,
    full_name: pickText(profile.full_name, application?.full_name),
    avatar_url: pickText(
      profile.avatar_url,
      application?.avatar_url,
      profile.line_picture_url
    ),
    salon_location: pickText(profile.salon_location, application?.salon_location),
    salon_name: pickText(profile.salon_name, application?.salon_name),
    industries: industryLinksToIndustries(industryLinks),
    industry_links: industryLinks,
    strengths: pickText(profile.strengths, application?.strengths),
    training_topics: pickText(profile.training_topics, application?.training_topics),
    work_description: pickText(profile.work_description, application?.work_description),
    bio: pickText(profile.bio),
    is_public: profile.is_public === true,
    name_public: isInstructorNamePublic(profile.name_public),
  };
}

export function mergeAdminInstructor(
  profile: {
    id: string;
    email?: string | null;
    full_name?: string | null;
    avatar_url?: string | null;
    salon_location?: string | null;
    salon_name?: string | null;
    phone?: string | null;
    industries?: string[] | null;
    industry_links?: IndustryLink[] | null;
    website_urls?: string[] | null;
    website_url?: string | null;
    strengths?: string | null;
    training_topics?: string | null;
    work_description?: string | null;
    bio?: string | null;
    is_public?: boolean | null;
    name_public?: boolean | null;
    interest_level?: string | null;
    preferred_time_slot?: string | null;
    qa_preference?: string | null;
    delivery_preference?: string | null;
    archive_permission?: string | null;
    lecture_frequency?: string | null;
    contact_preference?: string | null;
    line_intro_ok?: boolean | null;
    application_notes?: string | null;
    instructor_application_status?: string | null;
    applied_at?: string | null;
    created_at?: string;
    role?: string;
  },
  application?: ApplicationSnapshot | null
) {
  const publicView = mergePublicInstructor(profile, application);
  const pick = (
    current: string | null | undefined,
    fallback: string | null | undefined
  ) => pickText(current, fallback);

  return {
    ...profile,
    ...publicView,
    email: profile.email ?? null,
    phone: pick(profile.phone, application?.phone),
    interest_level: pick(profile.interest_level, application?.interest_level),
    preferred_time_slot: pick(profile.preferred_time_slot, application?.preferred_time_slot),
    qa_preference: pick(profile.qa_preference, application?.qa_preference),
    delivery_preference: pick(profile.delivery_preference, application?.delivery_preference),
    archive_permission: pick(profile.archive_permission, application?.archive_permission),
    lecture_frequency: pick(profile.lecture_frequency, application?.lecture_frequency),
    contact_preference: pick(profile.contact_preference, application?.contact_preference),
    line_intro_ok:
      profile.line_intro_ok != null
        ? profile.line_intro_ok
        : application?.line_intro_ok ?? null,
    application_notes: pick(profile.application_notes, application?.application_notes),
    instructor_application_status: profile.instructor_application_status ?? null,
    applied_at: profile.applied_at ?? null,
    created_at: profile.created_at || new Date().toISOString(),
    role: profile.role,
  };
}

export async function fetchApprovedApplicationsByEmail(
  supabase: SupabaseClient,
  emails: Array<string | null | undefined>
): Promise<Map<string, ApplicationSnapshot>> {
  const unique = Array.from(
    new Set(
      emails
        .map((email) => email?.trim().toLowerCase())
        .filter((email): email is string => Boolean(email))
    )
  );
  const map = new Map<string, ApplicationSnapshot>();
  if (unique.length === 0) return map;

  const { data } = await supabase
    .from("instructor_application_submissions")
    .select(APPLICATION_ADMIN_SELECT)
    .eq("status", "approved")
    .in("email", unique)
    .order("created_at", { ascending: false });

  for (const row of data || []) {
    const email = typeof row.email === "string" ? row.email.trim().toLowerCase() : "";
    if (email && !map.has(email)) {
      map.set(email, row as ApplicationSnapshot);
    }
  }

  return map;
}

export async function fetchApprovedApplicationsByEmailSafe(
  emails: Array<string | null | undefined>,
  fallbackClient?: SupabaseClient
): Promise<Map<string, ApplicationSnapshot>> {
  try {
    return await fetchApprovedApplicationsByEmail(createAdminClient(), emails);
  } catch {
    if (!fallbackClient) return new Map();
    try {
      return await fetchApprovedApplicationsByEmail(fallbackClient, emails);
    } catch {
      return new Map();
    }
  }
}
