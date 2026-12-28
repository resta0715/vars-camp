export type ZoomAutoMeetingResult =
  | { ok: true; meetingId: string; passcode: string }
  | { ok: false; configured: false }
  | { ok: false; configured: true; error: string };

export async function requestZoomMeeting(input: {
  topic: string;
  startTime: string;
  durationMinutes: number;
  instructorId?: string;
}): Promise<ZoomAutoMeetingResult> {
  const res = await fetch("/api/zoom/meetings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  const data = (await res.json().catch(() => ({}))) as {
    meetingId?: string;
    passcode?: string;
    error?: string;
  };

  if (res.ok && data.meetingId) {
    return {
      ok: true,
      meetingId: String(data.meetingId),
      passcode: String(data.passcode || ""),
    };
  }

  if (res.status === 503) {
    return { ok: false, configured: false };
  }

  return {
    ok: false,
    configured: true,
    error:
      typeof data.error === "string"
        ? data.error
        : "Zoomミーティングの自動作成に失敗しました",
  };
}
