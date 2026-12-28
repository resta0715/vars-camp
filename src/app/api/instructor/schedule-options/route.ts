import { NextRequest, NextResponse } from "next/server";
import { canAccessAdmin } from "@/lib/admin-access";
import { loadOccupyingEvents, type CategoryLite } from "@/lib/academy-occupying";
import { addDaysYmd, openBookingWindows, parseYmd, toJstYmd } from "@/lib/academy-schedule";
import { buildInstructorScheduleDays } from "@/lib/instructor-schedule-days";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { canUseTempTestBooking, tempTestBookingWindows } from "@/lib/temp-test-booking";
import type { InstructorAvailability } from "@/types/database";

export const runtime = "nodejs";

const MAX_RANGE_DAYS = 40;

export async function GET(request: NextRequest) {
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

  const date = request.nextUrl.searchParams.get("date") || "";
  const fromParam = request.nextUrl.searchParams.get("from") || "";
  const toParam = request.nextUrl.searchParams.get("to") || "";
  const categoryId = request.nextUrl.searchParams.get("categoryId") || "";
  const minorSlugs = (request.nextUrl.searchParams.get("minorSlugs") || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const instructorIdParam = request.nextUrl.searchParams.get("instructorId") || "";
  const skipCategory = request.nextUrl.searchParams.get("skipCategory") === "1";
  const durationMinutes = Number(request.nextUrl.searchParams.get("durationMinutes") || "60");
  const instructorId = isAdmin && instructorIdParam ? instructorIdParam : user.id;
  const allowTempTest = instructorId === user.id && canUseTempTestBooking(user.email);
  const windows = [
    ...(allowTempTest ? tempTestBookingWindows(toJstYmd(new Date())) : []),
    ...openBookingWindows(),
  ];
  if (request.nextUrl.searchParams.get("windowsOnly") === "1") {
    return NextResponse.json({ windows, days: null, status: null });
  }

  const fromYmd = fromParam || date;
  const toYmd = toParam || date;

  try {
    const admin = createAdminClient();
    const [occupying, availRes, catRes] = await Promise.all([
      loadOccupyingEvents(admin),
      admin.from("instructor_availability").select("*").eq("instructor_id", instructorId),
      admin.from("categories").select("id, name, color, slug").like("slug", "major-%"),
    ]);
    const availability = (availRes.data || []) as InstructorAvailability[];
    const categories = (catRes.data || []) as CategoryLite[];

    let days = null;
    if (fromYmd && toYmd) {
      if (!parseYmd(fromYmd) || !parseYmd(toYmd) || fromYmd > toYmd) {
        return NextResponse.json({ error: "開催区分の範囲が不正です" }, { status: 400 });
      }
      const limit = addDaysYmd(fromYmd, MAX_RANGE_DAYS);
      if (limit && toYmd > limit) {
        return NextResponse.json({ error: "範囲が広すぎます" }, { status: 400 });
      }
      days = buildInstructorScheduleDays({
        fromYmd,
        toYmd,
        occupying,
        instructorId,
        categoryId: categoryId || null,
        minorSlugs,
        durationMinutes,
        availability,
        categories,
        bypassWindow: isAdmin,
        bypassQuota: isAdmin,
        allowTempTest,
        bypassCategory: skipCategory,
      });
    }

    return NextResponse.json({
      windows,
      days,
      status: date ? days?.find((day) => day.ymd === date) || null : null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "読み込みに失敗しました";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
