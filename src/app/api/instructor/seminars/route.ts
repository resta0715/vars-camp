import { NextRequest, NextResponse } from "next/server";
import { canAccessAdmin } from "@/lib/admin-access";
import { loadOccupyingEvents } from "@/lib/academy-occupying";
import {
  isLectureHour,
  jstLectureAt,
  validateAcademyLecture,
  type LectureHour,
} from "@/lib/academy-schedule";
import { isWithinAvailability } from "@/lib/scheduling";
import { SINGLE_SESSION_PRICE_YEN, viewerSeminarPrice } from "@/lib/pricing";
import {
  normalizeCategorySelection,
  parseCategorySelection,
  validateCategorySelection,
} from "@/lib/seminar-taxonomy";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { canUseTempTestBooking, isTempTestBookingYmd } from "@/lib/temp-test-booking";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  const isAdmin = canAccessAdmin(profile?.role, user.email);
  if (profile?.role !== "instructor" && !isAdmin) {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  let body: {
    instructor_id?: string;
    title?: string;
    description?: string;
    seminar_type?: string;
    category_id?: string;
    major_slugs?: string[];
    minor_slugs?: string[];
    category_other_text?: string;
    lecture_date?: string;
    lecture_hour?: number;
    duration_minutes?: number;
    capacity?: number | null;
    location?: string | null;
    zoom_meeting_id?: string | null;
    zoom_passcode?: string | null;
    recording_url?: string | null;
    price?: number;
    tags?: string[];
    is_published?: boolean;
    agreed_to_instructor_terms?: boolean;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  if (!body.title?.trim()) {
    return NextResponse.json({ error: "タイトルは必須です" }, { status: 400 });
  }
  if (!body.agreed_to_instructor_terms) {
    return NextResponse.json({ error: "講師向け規約への同意が必要です" }, { status: 400 });
  }

  const selection = normalizeCategorySelection(parseCategorySelection(body));
  const categoryError = validateCategorySelection(selection);
  if (categoryError) {
    return NextResponse.json({ error: categoryError }, { status: 400 });
  }

  const instructorId = isAdmin && body.instructor_id ? body.instructor_id : user.id;
  const seminarType = isAdmin ? body.seminar_type || "realtime" : "realtime";
  let scheduledAt: string | null = null;
  const allowTempTest = instructorId === user.id && canUseTempTestBooking(user.email);
  const isTempTestBooking =
    allowTempTest && seminarType !== "ondemand" && isTempTestBookingYmd(body.lecture_date || "");
  const admin = createAdminClient();

  if (seminarType !== "ondemand") {
    const hour = Number(body.lecture_hour);
    if (!body.lecture_date || !isLectureHour(hour)) {
      return NextResponse.json(
        { error: "開催日と開始時刻（18時・19時・20時）を選んでください" },
        { status: 400 }
      );
    }
    try {
      const occupying = await loadOccupyingEvents(admin);
      const error = validateAcademyLecture(
        {
          instructorId,
          categoryId: body.category_id || selection.majorSlugs[0] || null,
          minorSlugs: selection.minorSlugs,
          ymd: body.lecture_date,
          hour,
          bypassWindow: isAdmin,
          bypassQuota: isAdmin,
          allowTempTest,
          bypassCategory: false,
        },
        occupying
      );
      if (error) {
        return NextResponse.json({ error }, { status: 400 });
      }
      scheduledAt = jstLectureAt(body.lecture_date, hour as LectureHour).toISOString();
      const { data: availRows } = await admin
        .from("instructor_availability")
        .select("*")
        .eq("instructor_id", instructorId);
      if (
        !isWithinAvailability(
          scheduledAt,
          body.duration_minutes || 60,
          availRows || []
        )
      ) {
        return NextResponse.json(
          { error: "選択した日時は、公開枠（未設定時は水〜土 18:00〜21:00）の範囲外です" },
          { status: 400 }
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "日程の確認に失敗しました";
      return NextResponse.json({ error: message }, { status: 500 });
    }
  }

  let categoryId = body.category_id || null;
  if (selection.majorSlugs[0]) {
    const { data: majorRow } = await admin
      .from("categories")
      .select("id")
      .eq("slug", selection.majorSlugs[0])
      .maybeSingle();
    if (majorRow?.id) categoryId = majorRow.id;
  }

  const insert = {
    instructor_id: instructorId,
    title: body.title.trim(),
    description: body.description || "",
    seminar_type: seminarType,
    category_id: categoryId,
    major_slugs: selection.majorSlugs,
    minor_slugs: selection.minorSlugs,
    category_other_text: selection.otherText || null,
    scheduled_at: scheduledAt,
    duration_minutes: isAdmin ? body.duration_minutes || 60 : 60,
    capacity: isAdmin ? body.capacity ?? null : null,
    location: isAdmin ? body.location || null : null,
    zoom_meeting_id: body.zoom_meeting_id || null,
    zoom_passcode: body.zoom_passcode || null,
    recording_url: isAdmin ? body.recording_url || null : null,
    price: isAdmin
      ? body.price ?? 0
      : viewerSeminarPrice(SINGLE_SESSION_PRICE_YEN),
    tags: isAdmin ? body.tags || [] : [],
    is_published: Boolean(body.is_published),
    // テスト枠は管理者でも承認待ちで入れ、視聴者の一覧に出さない
    is_approved: isAdmin && !isTempTestBooking,
  };

  const writer = isAdmin ? createAdminClient() : supabase;
  const { data, error } = await writer.from("seminars").insert(insert).select("id").single();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id: data.id, scheduled_at: scheduledAt });
}
