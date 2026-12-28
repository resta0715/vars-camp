import { NextResponse } from "next/server";
import { loadOccupyingEvents } from "@/lib/academy-occupying";
import { isLectureHour, toJstYmd, validateAcademyLecture } from "@/lib/academy-schedule";
import {
  deleteJanSeminar,
  findOwnJanSeminar,
  insertJanConfirmedSeminar,
  resolveJanInstructorId,
} from "@/lib/jan-confirmed";
import {
  JAN_LAUNCH_CAMPAIGN,
  JAN_LAUNCH_MAX,
  formatJanSlot,
  isJanLaunchYmd,
} from "@/lib/jan-launch";
import { loadJanLaunchState } from "@/lib/jan-launch-state";
import {
  isMissingRelation,
  normalizeBookingEmail,
  normalizeBookingName,
} from "@/lib/jan-public-booking";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CLOSED_MESSAGE = "1月の5枠は、すべて埋まりました。";
const DAY_MESSAGE = "この日はすでに埋まりました。別の日を選んでください。";
const EMAIL_MESSAGE = "このメールアドレスでは、すでに1枠予約が入っています。";

export async function GET() {
  try {
    const admin = createAdminClient();
    const probe = await admin.from("jan_public_bookings").select("id").limit(1);
    if (probe.error && isMissingRelation(probe.error)) {
      return NextResponse.json(
        { error: "受付の準備中です。しばらくしてからもう一度お試しください。" },
        { status: 503 }
      );
    }
    if (probe.error) {
      return NextResponse.json({ error: probe.error.message }, { status: 500 });
    }
    const state = await loadJanLaunchState(admin);
    return NextResponse.json({
      days: state.days,
      closed: state.closed,
      filled: state.claimedCount,
      max: JAN_LAUNCH_MAX,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "読み込みに失敗しました";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let body: { name?: string; email?: string; ymd?: string; hour?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  const name = normalizeBookingName(body.name || "");
  const email = normalizeBookingEmail(body.email || "");
  const ymd = (body.ymd || "").trim();
  const hour = Number(body.hour);
  if (!name) {
    return NextResponse.json({ error: "お名前を入力してください" }, { status: 400 });
  }
  if (!email) {
    return NextResponse.json({ error: "メールアドレスを正しく入力してください" }, { status: 400 });
  }
  if (!isJanLaunchYmd(ymd) || !isLectureHour(hour)) {
    return NextResponse.json({ error: "日付と開始時刻を選んでください" }, { status: 400 });
  }

  try {
    const admin = createAdminClient();
    const state = await loadJanLaunchState(admin);
    if (state.closed) {
      return NextResponse.json({ error: CLOSED_MESSAGE, closed: true }, { status: 409 });
    }
    const day = state.days.find((item) => item.ymd === ymd);
    if (!day?.available) {
      return NextResponse.json({ error: DAY_MESSAGE }, { status: 409 });
    }

    const { data: existing, error: existingError } = await admin
      .from("jan_public_bookings")
      .select("id, ymd, hour")
      .eq("campaign", JAN_LAUNCH_CAMPAIGN)
      .eq("email", email)
      .maybeSingle();
    if (existingError && !isMissingRelation(existingError)) {
      return NextResponse.json({ error: existingError.message }, { status: 500 });
    }
    if (existing) {
      if (existing.ymd === ymd && existing.hour === hour) {
        return NextResponse.json({
          claimed: { ymd, hour, label: formatJanSlot(ymd, hour) },
        });
      }
      return NextResponse.json({ error: EMAIL_MESSAGE }, { status: 409 });
    }

    const instructorId = await resolveJanInstructorId(admin, email, name);
    const ownSeminarId = await findOwnJanSeminar(admin, instructorId, ymd, hour);
    if (ownSeminarId) {
      return NextResponse.json({
        claimed: { ymd, hour, label: formatJanSlot(ymd, hour) },
      });
    }

    const occupying = await loadOccupyingEvents(admin);
    const scheduleError = validateAcademyLecture(
      {
        instructorId,
        categoryId: null,
        ymd,
        hour,
        bypassWindow: true,
        bypassQuota: false,
        bypassCategory: true,
      },
      occupying
    );
    if (scheduleError) {
      return NextResponse.json({ error: scheduleError }, { status: 409 });
    }

    const created = await insertJanConfirmedSeminar(admin, { instructorId, ymd, hour });
    if ("error" in created) {
      return NextResponse.json({ error: created.error }, { status: 500 });
    }

    const [{ data: inviteSame }, afterEvents, afterState] = await Promise.all([
      admin
        .from("launch_invites")
        .select("id")
        .eq("campaign", JAN_LAUNCH_CAMPAIGN)
        .eq("claimed_ymd", ymd)
        .limit(1),
      loadOccupyingEvents(admin),
      loadJanLaunchState(admin),
    ]);

    const othersOnDay = afterEvents.filter(
      (event) => toJstYmd(event.scheduled_at) === ymd && event.id !== created.id
    );
    const overflow = afterState.claimedCount > JAN_LAUNCH_MAX;
    if ((inviteSame || []).length > 0 || othersOnDay.length > 0 || overflow) {
      await deleteJanSeminar(admin, created.id);
      return NextResponse.json(
        { error: overflow ? CLOSED_MESSAGE : DAY_MESSAGE, closed: overflow },
        { status: 409 }
      );
    }

    return NextResponse.json({
      claimed: { ymd, hour, label: formatJanSlot(ymd, hour) },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "保存に失敗しました";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
