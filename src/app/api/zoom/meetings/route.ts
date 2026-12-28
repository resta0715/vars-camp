import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { canAccessAdmin } from "@/lib/admin-access";
import { instructorAllowsArchive } from "@/lib/zoom-recording";
import { createZoomMeeting, hasZoomS2SConfig } from "@/lib/zoom-s2s";

async function requireSeminarCreator() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: "ログインが必要です" }, { status: 401 }) };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, email")
    .eq("id", user.id)
    .single();

  const isAdmin = canAccessAdmin(profile?.role, profile?.email || user.email);
  const allowed = profile?.role === "instructor" || isAdmin;
  if (!allowed) {
    return { error: NextResponse.json({ error: "権限がありません" }, { status: 403 }) };
  }

  return { user, isAdmin, supabase };
}

export async function GET() {
  const auth = await requireSeminarCreator();
  if ("error" in auth && auth.error) return auth.error;

  return NextResponse.json({ configured: hasZoomS2SConfig() });
}

export async function POST(request: Request) {
  const auth = await requireSeminarCreator();
  if ("error" in auth && auth.error) return auth.error;

  if (!hasZoomS2SConfig()) {
    return NextResponse.json({ error: "Zoom S2S が未設定です" }, { status: 503 });
  }

  let body: {
    topic?: string;
    startTime?: string;
    durationMinutes?: number;
    instructorId?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  const topic = body.topic?.trim();
  const startTime = body.startTime?.trim();
  const durationMinutes = Number(body.durationMinutes);
  if (!topic || !startTime) {
    return NextResponse.json(
      { error: "タイトルと開催日時が必要です" },
      { status: 400 }
    );
  }

  const instructorId =
    auth.isAdmin && body.instructorId?.trim() ? body.instructorId.trim() : auth.user.id;
  const autoRecord = await instructorAllowsArchive(auth.supabase, instructorId);

  try {
    const meeting = await createZoomMeeting({
      topic,
      startTime,
      durationMinutes: Number.isFinite(durationMinutes) ? durationMinutes : 60,
      autoRecord,
    });
    return NextResponse.json({
      meetingId: meeting.meetingId,
      passcode: meeting.passcode,
      autoRecording: meeting.autoRecording,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Zoomミーティングの作成に失敗しました";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
