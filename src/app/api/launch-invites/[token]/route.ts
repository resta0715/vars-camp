import { NextResponse } from "next/server";
import { loadOccupyingEvents } from "@/lib/academy-occupying";
import { isLectureHour, toJstYmd, validateAcademyLecture } from "@/lib/academy-schedule";
import {
  JAN_LAUNCH_CAMPAIGN,
  JAN_LAUNCH_MAX,
  formatJanSlot,
  isJanLaunchYmd,
} from "@/lib/jan-launch";
import { deleteJanSeminar, insertJanConfirmedSeminar } from "@/lib/jan-confirmed";
import { loadJanLaunchState } from "@/lib/jan-launch-state";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ token: string }> };

async function loadInvite(token: string) {
  const admin = createAdminClient();
  const { data: invite } = await admin
    .from("launch_invites")
    .select("id, token, instructor_id, claimed_ymd, claimed_hour, claimed_at, unavailable_at, hold_id")
    .eq("campaign", JAN_LAUNCH_CAMPAIGN)
    .eq("token", token)
    .maybeSingle();
  if (!invite) return { admin, invite: null, instructor: null };
  const { data: instructor } = await admin
    .from("profiles")
    .select("id, full_name")
    .eq("id", invite.instructor_id)
    .maybeSingle();
  return { admin, invite, instructor };
}

export async function GET(_request: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  try {
    const { admin, invite, instructor } = await loadInvite(token);
    if (!invite) {
      return NextResponse.json({ error: "リンクが無効です" }, { status: 404 });
    }
    const state = await loadJanLaunchState(admin);
    return NextResponse.json({
      instructorName: instructor?.full_name || null,
      claimed:
        invite.claimed_ymd && invite.claimed_hour
          ? {
              ymd: invite.claimed_ymd,
              hour: invite.claimed_hour,
              label: formatJanSlot(invite.claimed_ymd, invite.claimed_hour),
            }
          : null,
      unavailable: Boolean(invite.unavailable_at) && !invite.claimed_ymd,
      closed: state.closed && !invite.claimed_ymd && !invite.unavailable_at,
      days: state.days,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "読み込みに失敗しました";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  let body: { ymd?: string; hour?: number; unavailable?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  try {
    const { admin, invite, instructor } = await loadInvite(token);
    if (!invite) {
      return NextResponse.json({ error: "リンクが無効です" }, { status: 404 });
    }
    if (invite.claimed_ymd && invite.claimed_hour) {
      return NextResponse.json({
        claimed: {
          ymd: invite.claimed_ymd,
          hour: invite.claimed_hour,
          label: formatJanSlot(invite.claimed_ymd, invite.claimed_hour),
        },
      });
    }

    if (body.unavailable) {
      if (invite.unavailable_at) {
        return NextResponse.json({ unavailable: true });
      }
      const now = new Date().toISOString();
      const { error } = await admin
        .from("launch_invites")
        .update({
          unavailable_at: now,
          updated_at: now,
        })
        .eq("id", invite.id)
        .is("claimed_ymd", null);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ unavailable: true, instructorName: instructor?.full_name || null });
    }

    const ymd = (body.ymd || "").trim();
    const hour = Number(body.hour);
    if (!isJanLaunchYmd(ymd) || !isLectureHour(hour)) {
      return NextResponse.json({ error: "日時を選んでください" }, { status: 400 });
    }

    const state = await loadJanLaunchState(admin);
    if (state.closed) {
      return NextResponse.json(
        { error: "今回の1月開催は、日程の調整が終わりました。" },
        { status: 409 }
      );
    }
    const day = state.days.find((item) => item.ymd === ymd);
    if (!day?.available) {
      return NextResponse.json(
        { error: "この日時はすでに調整済みです。別の日を選んでください。" },
        { status: 409 }
      );
    }

    const occupying = await loadOccupyingEvents(admin);
    const scheduleError = validateAcademyLecture(
      {
        instructorId: invite.instructor_id,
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

    const created = await insertJanConfirmedSeminar(admin, {
      instructorId: invite.instructor_id,
      ymd,
      hour,
    });
    if ("error" in created) {
      return NextResponse.json(
        { error: "この日時はすでに調整済みです。別の日を選んでください。" },
        { status: 409 }
      );
    }

    const claimedAt = new Date().toISOString();
    const { error: claimError } = await admin
      .from("launch_invites")
      .update({
        claimed_ymd: ymd,
        claimed_hour: hour,
        claimed_at: claimedAt,
        unavailable_at: null,
        hold_id: null,
        updated_at: claimedAt,
      })
      .eq("id", invite.id)
      .is("claimed_ymd", null);

    if (claimError) {
      await deleteJanSeminar(admin, created.id);
      return NextResponse.json(
        { error: "この日時はすでに調整済みです。別の日を選んでください。" },
        { status: 409 }
      );
    }

    const [{ data: publicSame }, afterEvents, after] = await Promise.all([
      admin
        .from("jan_public_bookings")
        .select("id")
        .eq("campaign", JAN_LAUNCH_CAMPAIGN)
        .eq("ymd", ymd)
        .limit(1),
      loadOccupyingEvents(admin),
      loadJanLaunchState(admin),
    ]);

    const othersOnDay = afterEvents.filter(
      (event) => toJstYmd(event.scheduled_at) === ymd && event.id !== created.id
    );
    if ((publicSame || []).length > 0 || othersOnDay.length > 0 || after.claimedCount > JAN_LAUNCH_MAX) {
      await admin
        .from("launch_invites")
        .update({
          claimed_ymd: null,
          claimed_hour: null,
          claimed_at: null,
          hold_id: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", invite.id);
      await deleteJanSeminar(admin, created.id);
      const overflow = after.claimedCount > JAN_LAUNCH_MAX;
      return NextResponse.json(
        {
          error: overflow
            ? "今回の1月開催は、日程の調整が終わりました。"
            : "この日時はすでに調整済みです。別の日を選んでください。",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      claimed: {
        ymd,
        hour,
        label: formatJanSlot(ymd, hour),
      },
      instructorName: instructor?.full_name || null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "保存に失敗しました";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
