import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  validateApplicationPayload,
  normalizeIndustryLinks,
  industryLinksToIndustries,
  industryLinksToWebsiteUrls,
} from "@/lib/instructor-application";
import type { InstructorApplicationFormData } from "@/lib/instructor-application";
import { isMissingLineUserColumn, readInstructorApplyToken } from "@/lib/line-apply-link";

type GuestPayload = InstructorApplicationFormData & {
  email: string;
  agreed_to_instructor_terms?: boolean;
  line_token?: string;
};

const LINE_REQUIRED =
  "公式LINEのトークで「講師登録」と送って届いたページから申し込んでください。";

export async function POST(request: Request) {
  let body: GuestPayload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  if (!body.email?.trim()) {
    return NextResponse.json({ error: "メールアドレスは必須です" }, { status: 400 });
  }
  if (body.agreed_to_instructor_terms !== true) {
    return NextResponse.json(
      { error: "講師向け規約・利用ガイドへの同意が必要です" },
      { status: 400 }
    );
  }

  const validationError = validateApplicationPayload(body);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const industryLinks = normalizeIndustryLinks(body.industry_links);
  if (industryLinks.length === 0) {
    return NextResponse.json({ error: "業種・専門分野を1つ以上入力してください" }, { status: 400 });
  }

  const industries = industryLinksToIndustries(industryLinks);
  const website_urls = industryLinksToWebsiteUrls(industryLinks);
  const linked = readInstructorApplyToken(body.line_token?.trim() || "");
  if (!linked) {
    return NextResponse.json({ error: LINE_REQUIRED }, { status: 400 });
  }

  const admin = createAdminClient();
  const email = body.email.trim();
  const lineLookup = await admin
    .from("instructor_application_submissions")
    .select("id")
    .eq("line_user_id", linked.lineUserId)
    .eq("status", "pending")
    .limit(1);
  const missingLineColumn = isMissingLineUserColumn(lineLookup.error);
  if (missingLineColumn) {
    console.error("[instructor apply] line_user_id column is missing; LINE id is not stored");
  }
  if (lineLookup.error && !missingLineColumn) {
    return NextResponse.json({ error: lineLookup.error.message }, { status: 500 });
  }

  const { data: sameEmail, error: emailError } = await admin
    .from("instructor_application_submissions")
    .select("id")
    .eq("email", email)
    .eq("status", "pending")
    .limit(1);
  if (emailError) {
    return NextResponse.json({ error: emailError.message }, { status: 500 });
  }
  if ((lineLookup.data && lineLookup.data.length > 0) || (sameEmail && sameEmail.length > 0)) {
    return NextResponse.json(
      { error: "この公式LINE、またはこのメールアドレスの申込は、すでに受け付けています。承認をお待ちください。" },
      { status: 400 }
    );
  }

  const row: Record<string, unknown> = {
    email,
    full_name: body.full_name.trim(),
    avatar_url: body.avatar_url?.trim() || null,
    salon_name: "",
    phone: body.phone?.trim() || "",
    salon_location: body.salon_location.trim(),
    business_type: "",
    industry_links: industryLinks,
    industries,
    website_urls,
    strengths: body.strengths?.trim() || null,
    training_topics: body.training_topics?.trim() || null,
    work_description: body.work_description?.trim() || null,
    interest_level: body.interest_level,
    preferred_time_slot: body.preferred_time_slot,
    qa_preference: body.qa_preference,
    delivery_preference: body.delivery_preference || null,
    archive_permission: body.archive_permission || null,
    lecture_frequency: body.lecture_frequency,
    contact_preference: body.contact_preference,
    line_intro_ok: body.line_intro_ok ?? null,
    application_notes: body.application_notes?.trim() || null,
    status: "pending",
  };
  if (!missingLineColumn) {
    row.line_user_id = linked.lineUserId;
  }

  let { error } = await admin.from("instructor_application_submissions").insert(row);
  if (error && isMissingLineUserColumn(error)) {
    delete row.line_user_id;
    console.error("[instructor apply] line_user_id column is missing; LINE id is not stored");
    ({ error } = await admin.from("instructor_application_submissions").insert(row));
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
