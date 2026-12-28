import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { canAccessAdmin, isViewerRole } from "@/lib/admin-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { SUBSCRIPTION_ACCESS_STATUSES, viewerSeminarPrice } from "@/lib/pricing";
import { ensureSeminarZoomMeeting } from "@/lib/zoom-ensure-meeting";
import { extractMeetingNumber } from "@/lib/zoom-s2s";
import { canInstructorJoinAsGuest } from "@/lib/zoom-access";

export async function POST(request: Request) {
  const sdkKey = process.env.ZOOM_MEETING_SDK_KEY;
  const sdkSecret = process.env.ZOOM_MEETING_SDK_SECRET;
  if (!sdkKey || !sdkSecret) {
    return NextResponse.json(
      { error: "Zoom配信が未設定です（管理者にお問い合わせください）" },
      { status: 500 }
    );
  }

  let seminarId: string | undefined;
  let asHost = false;
  try {
    const body = await request.json();
    seminarId = body.seminarId;
    asHost = body.asHost === true;
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }
  if (!seminarId) {
    return NextResponse.json({ error: "seminarId が必要です" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name, email")
    .eq("id", user.id)
    .single();

  const admin = createAdminClient();
  const { data: seminar, error: seminarError } = await admin
    .from("seminars")
    .select("id, title, instructor_id, seminar_type, scheduled_at, duration_minutes, price, is_published, is_approved, zoom_meeting_id, zoom_url, zoom_passcode")
    .eq("id", seminarId)
    .maybeSingle();

  if (seminarError) {
    return NextResponse.json(
      { error: "研修の読み込みに失敗しました。もう一度お試しください" },
      { status: 500 }
    );
  }
  if (!seminar) {
    return NextResponse.json({ error: "研修が見つかりません" }, { status: 404 });
  }
  if (seminar.seminar_type !== "realtime") {
    return NextResponse.json({ error: "ライブ研修ではありません" }, { status: 400 });
  }

  const viewerMode = isViewerRole(profile?.role);
  const isOwner = seminar.instructor_id === user.id && !viewerMode;
  const isAdminUser = canAccessAdmin(profile?.role, profile?.email || user.email) && !viewerMode;
  // 担当講師は常にホスト。運営がホストになるのは、講師ページの「配信を開始する」だけ。
  // 公開ページの「サイト内で参加する」は asHost: false なので、運営アカウントでも受講者として入る。
  // 権限切り替えでサブスク・無料会員にしているときは、担当講師でも受講者として入る。
  const isHost = isOwner || (asHost && isAdminUser);
  // 他講師は参加者（role 0）。公開済みの講習ページから入る。ルーム作成やホスト開始はしない。
  const isInstructorGuest = !isHost && canInstructorJoinAsGuest(profile?.role, seminar);

  let meetingNumber = extractMeetingNumber(seminar.zoom_meeting_id || seminar.zoom_url);
  let passcode = seminar.zoom_passcode || "";
  if (!meetingNumber) {
    if (!isHost) {
      return NextResponse.json(
        { error: "この研修にはZoomミーティングが設定されていません" },
        { status: 400 }
      );
    }
    try {
      const ensured = await ensureSeminarZoomMeeting(seminar);
      meetingNumber = ensured.meetingNumber;
      passcode = ensured.passcode;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "配信ルームの用意に失敗しました";
      return NextResponse.json({ error: message }, { status: 502 });
    }
  }

  // 受講者は予約・サブスク・無料。代理に指定された会員も入れる。
  // 代理を指定した本人は、サブスクでもこの講習には入れない。
  // 他講師は公開中のライブ講習なら予約不要。時間帯は参加者共通。
  if (!isHost) {
    const { data: seatRows, error: seatError } = await admin
      .from("bookings")
      .select("id, user_id, proxy_user_id")
      .eq("seminar_id", seminarId)
      .eq("status", "confirmed")
      .or(`user_id.eq.${user.id},proxy_user_id.eq.${user.id}`);
    if (seatError && !String(seatError.message || "").includes("proxy_user_id")) {
      return NextResponse.json(
        { error: "参加確認に失敗しました。もう一度お試しください" },
        { status: 500 }
      );
    }
    const seats = seatError ? [] : seatRows || [];
    const ownsWithProxy = seats.some(
      (row) => row.user_id === user.id && row.proxy_user_id && row.proxy_user_id !== user.id
    );
    if (ownsWithProxy) {
      return NextResponse.json(
        { error: "この講習は代理出席にしています。申し込んだ本人は入れません" },
        { status: 403 }
      );
    }

    if (!isInstructorGuest) {
      const { data: sub } = await supabase
        .from("subscriptions")
        .select("id")
        .eq("user_id", user.id)
        .in("status", [...SUBSCRIPTION_ACCESS_STATUSES])
        .limit(1)
        .maybeSingle();
      const isSubscriber = !!sub || profile?.role === "subscriber";
      const hasSeat = seats.some(
        (row) => row.user_id === user.id || row.proxy_user_id === user.id
      );
      const hasAccess = hasSeat || isSubscriber || viewerSeminarPrice(seminar.price) === 0;
      if (!hasAccess) {
        return NextResponse.json(
          { error: "この研修に参加する権限がありません（予約またはサブスクが必要です）" },
          { status: 403 }
        );
      }
    }

    // 開始30分前〜終了2時間後のみ
    if (seminar.scheduled_at) {
      const start = new Date(seminar.scheduled_at).getTime();
      const now = Date.now();
      const open = start - 30 * 60 * 1000;
      const close = start + (seminar.duration_minutes * 60 * 1000) + 2 * 60 * 60 * 1000;
      if (now < open) {
        return NextResponse.json({ error: "まだ参加できる時間ではありません" }, { status: 403 });
      }
      if (now > close) {
        return NextResponse.json({ error: "この研修は終了しました" }, { status: 403 });
      }
    }
  }

  const role = isHost ? 1 : 0;
  const iat = Math.floor(Date.now() / 1000) - 30;
  const exp = iat + 60 * 60 * 2;
  const payload = {
    appKey: sdkKey,
    sdkKey,
    mn: meetingNumber,
    role,
    iat,
    exp,
    tokenExp: exp,
  };

  const signature = jwt.sign(payload, sdkSecret, { algorithm: "HS256" });

  const rawName = (profile?.full_name || "").trim();
  const roleLabel = isHost ? "講師" : "視聴者";
  const displayName = rawName
    ? rawName.startsWith(`${roleLabel}｜`)
      ? rawName
      : `${roleLabel}｜${rawName}`
    : roleLabel;

  return NextResponse.json({
    signature,
    sdkKey,
    meetingNumber,
    passcode,
    userName: displayName,
    userEmail: profile?.email || user.email || "",
    role,
  });
}
