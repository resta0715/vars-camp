import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { canAccessAdmin } from "@/lib/admin-access";
import { toJstHour, toJstYmd } from "@/lib/academy-schedule";
import { deleteUnpublishedJanSeminar, findOwnJanSeminar } from "@/lib/jan-confirmed";
import { JAN_LAUNCH_CAMPAIGN, formatJanSlot, isJanLaunchYmd, janInviteMessage, janInviteUrl, appOrigin } from "@/lib/jan-launch";
import { JAN_PUBLIC_PATH, isMissingRelation } from "@/lib/jan-public-booking";
import { loadJanLaunchState } from "@/lib/jan-launch-state";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "ログインが必要です" }, { status: 401 }) };
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (!canAccessAdmin(profile?.role, user.email)) {
    return { error: NextResponse.json({ error: "権限がありません" }, { status: 403 }) };
  }
  return { admin: createAdminClient() };
}

async function loadPublicBookings(admin: ReturnType<typeof createAdminClient>) {
  const { data, error } = await admin
    .from("jan_public_bookings")
    .select("id, name, email, ymd, hour, created_at")
    .eq("campaign", JAN_LAUNCH_CAMPAIGN)
    .order("created_at", { ascending: true });
  if (error) {
    if (isMissingRelation(error)) return [];
    throw new Error(error.message);
  }
  return (data || []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    email: row.email as string,
    ymd: row.ymd as string,
    hour: row.hour as number,
    label: formatJanSlot(row.ymd as string, row.hour as number),
    created_at: row.created_at as string,
  }));
}

async function loadConfirmedSeminars(admin: ReturnType<typeof createAdminClient>) {
  const { data, error } = await admin
    .from("seminars")
    .select("id, instructor_id, title, scheduled_at, is_published")
    .gte("scheduled_at", "2027-01-16T00:00:00+09:00")
    .lt("scheduled_at", "2027-02-01T00:00:00+09:00")
    .order("scheduled_at", { ascending: true });
  if (error) throw new Error(error.message);
  const ids = Array.from(new Set((data || []).map((row) => row.instructor_id as string)));
  const { data: profiles } = ids.length
    ? await admin.from("profiles").select("id, full_name, email").in("id", ids)
    : { data: [] };
  return (data || [])
    .filter((row) => row.scheduled_at && isJanLaunchYmd(toJstYmd(row.scheduled_at as string)))
    .map((row) => {
      const profile = (profiles || []).find((item) => item.id === row.instructor_id);
      const ymd = toJstYmd(row.scheduled_at as string);
      const hour = toJstHour(row.scheduled_at as string);
      return {
        id: row.id as string,
        name: (profile?.full_name as string | null) || "（無名）",
        email: (profile?.email as string | null) || "",
        title: row.title as string,
        label: formatJanSlot(ymd, hour),
        published: Boolean(row.is_published),
      };
    });
}

export async function GET() {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const admin = auth.admin;

  const [{ data: instructors }, { data: invites }, state] = await Promise.all([
    admin
      .from("profiles")
      .select("id, full_name, email, salon_name, is_public")
      .eq("role", "instructor")
      .order("full_name", { ascending: true }),
    admin
      .from("launch_invites")
      .select("id, token, instructor_id, claimed_ymd, claimed_hour, claimed_at, unavailable_at, created_at")
      .eq("campaign", JAN_LAUNCH_CAMPAIGN)
      .order("created_at", { ascending: true }),
    loadJanLaunchState(admin),
  ]);

  const rows = (invites || []).map((invite) => {
    const instructor = (instructors || []).find((row) => row.id === invite.instructor_id);
    const url = janInviteUrl(invite.token as string);
    const name = (instructor?.full_name as string | null) || null;
    return {
      id: invite.id,
      instructor_id: invite.instructor_id,
      full_name: name,
      email: instructor?.email || null,
      salon_name: instructor?.salon_name || null,
      url,
      message: janInviteMessage(name, url),
      claimed_ymd: invite.claimed_ymd,
      claimed_hour: invite.claimed_hour,
      claimed_at: invite.claimed_at,
      unavailable_at: invite.unavailable_at,
    };
  });

  return NextResponse.json({
    instructors: instructors || [],
    invites: rows,
    claimedCount: state.claimedCount,
    closed: state.closed,
    days: state.days,
    publicUrl: `${appOrigin()}${JAN_PUBLIC_PATH}`,
    publicBookings: await loadPublicBookings(admin),
    confirmed: await loadConfirmedSeminars(admin),
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const admin = auth.admin;

  let body: {
    instructor_ids?: string[];
    action?: string;
    invite_id?: string;
    booking_id?: string;
    seminar_id?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  if (body.action === "release") {
    if (!body.invite_id) {
      return NextResponse.json({ error: "対象がありません" }, { status: 400 });
    }
    const { data: invite } = await admin
      .from("launch_invites")
      .select("id, hold_id, instructor_id, claimed_ymd, claimed_hour")
      .eq("id", body.invite_id)
      .eq("campaign", JAN_LAUNCH_CAMPAIGN)
      .maybeSingle();
    if (!invite) {
      return NextResponse.json({ error: "見つかりません" }, { status: 404 });
    }
    if (invite.hold_id) {
      await admin
        .from("instructor_holds")
        .update({ status: "released", updated_at: new Date().toISOString() })
        .eq("id", invite.hold_id);
    }
    if (invite.instructor_id && invite.claimed_ymd && invite.claimed_hour) {
      const seminarId = await findOwnJanSeminar(
        admin,
        invite.instructor_id as string,
        invite.claimed_ymd as string,
        invite.claimed_hour as number
      );
      if (seminarId) await deleteUnpublishedJanSeminar(admin, seminarId);
    }
    const { error } = await admin
      .from("launch_invites")
      .update({
        claimed_ymd: null,
        claimed_hour: null,
        claimed_at: null,
        unavailable_at: null,
        hold_id: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", invite.id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === "release_seminar") {
    if (!body.seminar_id) {
      return NextResponse.json({ error: "対象がありません" }, { status: 400 });
    }
    const message = await deleteUnpublishedJanSeminar(admin, body.seminar_id);
    if (message) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === "release_public") {
    if (!body.booking_id) {
      return NextResponse.json({ error: "対象がありません" }, { status: 400 });
    }
    const { error } = await admin
      .from("jan_public_bookings")
      .delete()
      .eq("id", body.booking_id)
      .eq("campaign", JAN_LAUNCH_CAMPAIGN);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  const ids = Array.from(
    new Set((body.instructor_ids || []).map((id) => id.trim()).filter(Boolean))
  );
  if (ids.length === 0) {
    return NextResponse.json({ error: "講師を選んでください" }, { status: 400 });
  }

  const { data: existing } = await admin
    .from("launch_invites")
    .select("instructor_id")
    .eq("campaign", JAN_LAUNCH_CAMPAIGN)
    .in("instructor_id", ids);
  const have = new Set((existing || []).map((row) => row.instructor_id as string));
  const toCreate = ids.filter((id) => !have.has(id));

  if (toCreate.length > 0) {
    const { error } = await admin.from("launch_invites").insert(
      toCreate.map((instructor_id) => ({
        campaign: JAN_LAUNCH_CAMPAIGN,
        instructor_id,
        token: randomBytes(12).toString("base64url"),
      }))
    );
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true, created: toCreate.length });
}
