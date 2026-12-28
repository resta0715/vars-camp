import { createAdminClient } from "@/lib/supabase/admin";
import { instructorAllowsArchive } from "@/lib/zoom-recording";
import {
  createZoomMeeting,
  extractMeetingNumber,
  hasZoomS2SConfig,
} from "@/lib/zoom-s2s";

export async function ensureSeminarZoomMeeting(seminar: {
  id: string;
  title: string | null;
  scheduled_at: string | null;
  duration_minutes: number;
  zoom_meeting_id: string | null;
  zoom_url: string | null;
  zoom_passcode: string | null;
  instructor_id?: string | null;
}): Promise<{ meetingNumber: string; passcode: string }> {
  const existing = extractMeetingNumber(seminar.zoom_meeting_id || seminar.zoom_url);
  if (existing) {
    return { meetingNumber: existing, passcode: seminar.zoom_passcode || "" };
  }

  if (!hasZoomS2SConfig()) {
    throw new Error("配信ルームを用意できません。管理者にお問い合わせください");
  }

  const admin = createAdminClient();
  let instructorId = seminar.instructor_id || null;
  if (!instructorId) {
    const { data } = await admin
      .from("seminars")
      .select("instructor_id")
      .eq("id", seminar.id)
      .maybeSingle();
    instructorId = data?.instructor_id || null;
  }
  const autoRecord = instructorId
    ? await instructorAllowsArchive(admin, instructorId)
    : false;

  const meeting = await createZoomMeeting({
    topic: seminar.title?.trim() || "Vアカデミー ライブ研修",
    startTime: seminar.scheduled_at || new Date().toISOString(),
    durationMinutes: seminar.duration_minutes || 60,
    autoRecord,
  });
  const { error } = await admin
    .from("seminars")
    .update({
      zoom_meeting_id: meeting.meetingId,
      zoom_passcode: meeting.passcode || null,
    })
    .eq("id", seminar.id);

  if (error) {
    throw new Error(
      "配信ルームの保存に失敗しました。もう一度「配信を開始する」を押してください"
    );
  }

  return { meetingNumber: meeting.meetingId, passcode: meeting.passcode };
}
