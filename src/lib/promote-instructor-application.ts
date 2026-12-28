import type { SupabaseClient } from "@supabase/supabase-js";
import { ensureAuthUserId } from "@/lib/ensure-auth-user";
import type { IndustryLink, InstructorApplicationSubmission, Profile } from "@/types/database";
import {
  industryLinksToIndustries,
  industryLinksToWebsiteUrls,
  normalizeIndustryLinks,
  parseIndustryLinksFromProfile,
} from "@/lib/instructor-application";

export type ApplicationSource = "guest" | "member";

type PromotableApplication = Pick<
  Profile,
  | "full_name"
  | "email"
  | "avatar_url"
  | "phone"
  | "salon_location"
  | "strengths"
  | "training_topics"
  | "work_description"
  | "interest_level"
  | "preferred_time_slot"
  | "qa_preference"
  | "delivery_preference"
  | "archive_permission"
  | "lecture_frequency"
  | "contact_preference"
  | "line_intro_ok"
  | "application_notes"
> & {
  industry_links?: IndustryLink[] | null;
  industries?: string[] | null;
  website_urls?: string[] | null;
};

export function buildPublicInstructorProfile(
  data: PromotableApplication
): Partial<Profile> {
  const industryLinks = normalizeIndustryLinks(parseIndustryLinksFromProfile(data));
  const industries = industryLinksToIndustries(industryLinks);
  const website_urls = industryLinksToWebsiteUrls(industryLinks);

  return {
    full_name: data.full_name?.trim() || null,
    email: data.email?.trim() || null,
    avatar_url: data.avatar_url?.trim() || null,
    phone: data.phone?.trim() || null,
    salon_location: data.salon_location?.trim() || null,
    industry_links: industryLinks,
    industries,
    website_urls,
    strengths: data.strengths?.trim() || null,
    training_topics: data.training_topics?.trim() || null,
    work_description: data.work_description?.trim() || null,
    interest_level: data.interest_level,
    preferred_time_slot: data.preferred_time_slot,
    qa_preference: data.qa_preference,
    delivery_preference: data.delivery_preference,
    archive_permission: data.archive_permission,
    lecture_frequency: data.lecture_frequency,
    contact_preference: data.contact_preference,
    line_intro_ok: data.line_intro_ok ?? null,
    application_notes: data.application_notes?.trim() || null,
    role: "instructor",
    is_public: true,
    instructor_application_status: "approved",
    applied_at: new Date().toISOString(),
  };
}

export function submissionToPromotable(
  submission: InstructorApplicationSubmission
): PromotableApplication {
  return {
    full_name: submission.full_name,
    email: submission.email,
    avatar_url: submission.avatar_url,
    phone: submission.phone,
    salon_location: submission.salon_location,
    industry_links: submission.industry_links,
    industries: submission.industries,
    website_urls: submission.website_urls,
    strengths: submission.strengths,
    training_topics: submission.training_topics,
    work_description: submission.work_description,
    interest_level: submission.interest_level,
    preferred_time_slot: submission.preferred_time_slot,
    qa_preference: submission.qa_preference,
    delivery_preference: submission.delivery_preference,
    archive_permission: submission.archive_permission,
    lecture_frequency: submission.lecture_frequency,
    contact_preference: submission.contact_preference,
    line_intro_ok: submission.line_intro_ok,
    application_notes: submission.application_notes,
  };
}

function isEmpty(value: unknown): boolean {
  if (value == null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

const FILLABLE_KEYS = [
  "full_name",
  "email",
  "avatar_url",
  "phone",
  "salon_location",
  "industry_links",
  "industries",
  "website_urls",
  "strengths",
  "training_topics",
  "work_description",
  "interest_level",
  "preferred_time_slot",
  "qa_preference",
  "delivery_preference",
  "archive_permission",
  "lecture_frequency",
  "contact_preference",
  "line_intro_ok",
  "application_notes",
] as const;

export function fillEmptyProfileFields(
  current: Partial<Profile>,
  incoming: Partial<Profile>
): Partial<Profile> {
  const patch: Partial<Profile> = {};
  for (const key of FILLABLE_KEYS) {
    if (isEmpty(current[key]) && !isEmpty(incoming[key])) {
      Object.assign(patch, { [key]: incoming[key] });
    }
  }
  if (current.role !== "admin" && current.role !== "instructor") {
    patch.role = "instructor";
  }
  if (current.instructor_application_status !== "approved") {
    patch.instructor_application_status = "approved";
  }
  const neverPublished =
    current.instructor_application_status !== "approved" ||
    (isEmpty(current.strengths) &&
      isEmpty(current.training_topics) &&
      isEmpty(current.work_description) &&
      isEmpty(current.avatar_url));
  if (current.is_public !== true && neverPublished) {
    patch.is_public = true;
  }
  if (isEmpty(current.applied_at) && incoming.applied_at) {
    patch.applied_at = incoming.applied_at;
  }
  return patch;
}

export async function upsertInstructorProfile(
  admin: SupabaseClient,
  userId: string,
  payload: Partial<Profile>
): Promise<string> {
  const { data, error } = await admin
    .from("profiles")
    .update(payload)
    .eq("id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (data?.id) return data.id;

  const { data: inserted, error: insertError } = await admin
    .from("profiles")
    .insert({ id: userId, ...payload })
    .select("id")
    .maybeSingle();

  if (!insertError && inserted?.id) return inserted.id;

  const { data: retried, error: retryError } = await admin
    .from("profiles")
    .update(payload)
    .eq("id", userId)
    .select("id")
    .maybeSingle();

  if (retryError || !retried?.id) {
    throw new Error(insertError?.message || retryError?.message || "講師プロフィールの保存に失敗しました");
  }
  return retried.id;
}

export async function applyApprovedApplicationToProfile(
  admin: SupabaseClient,
  submission: InstructorApplicationSubmission,
  options: { overwrite?: boolean } = {}
): Promise<string> {
  const userId = await ensureAuthUserId(submission.email, submission.full_name);
  const incoming = buildPublicInstructorProfile(submissionToPromotable(submission));

  const { data: current } = await admin
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (!current || options.overwrite) {
    await upsertInstructorProfile(admin, userId, incoming);
    return userId;
  }

  const patch = fillEmptyProfileFields(current as Profile, incoming);
  if (Object.keys(patch).length > 0) {
    await upsertInstructorProfile(admin, userId, patch);
  }
  return userId;
}

export async function syncApprovedSubmissionsToProfiles(
  admin: SupabaseClient
): Promise<number> {
  const { data: submissions, error } = await admin
    .from("instructor_application_submissions")
    .select("*")
    .eq("status", "approved");

  if (error) throw new Error(error.message);

  let synced = 0;
  for (const submission of submissions || []) {
    await applyApprovedApplicationToProfile(
      admin,
      submission as InstructorApplicationSubmission
    );
    synced += 1;
  }
  return synced;
}
