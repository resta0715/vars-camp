const TOKEN_URL = "https://zoom.us/oauth/token";
const API_BASE = "https://api.zoom.us/v2";

export function extractMeetingNumber(raw: string | null | undefined): string {
  if (!raw) return "";
  const m = raw.match(/\d[\d\s]*/g);
  if (!m) return "";
  return m.join("").replace(/\s/g, "");
}

export function hasZoomS2SConfig(): boolean {
  return Boolean(
    process.env.ZOOM_ACCOUNT_ID?.trim() &&
      process.env.ZOOM_S2S_CLIENT_ID?.trim() &&
      process.env.ZOOM_S2S_CLIENT_SECRET?.trim()
  );
}

export async function getZoomAccessToken(): Promise<string> {
  const accountId = process.env.ZOOM_ACCOUNT_ID?.trim();
  const clientId = process.env.ZOOM_S2S_CLIENT_ID?.trim();
  const clientSecret = process.env.ZOOM_S2S_CLIENT_SECRET?.trim();
  if (!accountId || !clientId || !clientSecret) {
    throw new Error("Zoom S2S が未設定です");
  }

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const url = `${TOKEN_URL}?${new URLSearchParams({
    grant_type: "account_credentials",
    account_id: accountId,
  })}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
  });
  if (!res.ok) {
    throw new Error("Zoom認証に失敗しました");
  }

  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error("Zoom認証に失敗しました");
  }
  return data.access_token;
}

function toZoomStartTime(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed}:00`;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 19);
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("開催日時が不正です");
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}:${pad(parsed.getSeconds())}`;
}

export async function createZoomMeeting(input: {
  topic: string;
  startTime: string;
  durationMinutes: number;
  /** アンケートでアーカイブ可能の講師だけ true。作成時にしか付けられない */
  autoRecord?: boolean;
}): Promise<{ meetingId: string; passcode: string; autoRecording: "cloud" | "none" }> {
  const token = await getZoomAccessToken();
  const autoRecording = input.autoRecord ? "cloud" : "none";
  const payload = {
    topic: input.topic,
    type: 2,
    start_time: toZoomStartTime(input.startTime),
    duration: Math.max(15, Math.round(input.durationMinutes) || 60),
    timezone: "Asia/Tokyo",
    settings: {
      join_before_host: true,
      waiting_room: false,
      auto_recording: autoRecording,
      mute_upon_entry: false,
      audio: "both",
      host_video: true,
      participant_video: true,
    },
  };

  const res = await fetch(`${API_BASE}/users/me/meetings`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(await zoomErrorMessage(res));
  }

  const meeting = (await res.json()) as {
    id?: number | string;
    password?: string;
    passcode?: string;
  };
  const meetingId = meeting.id != null ? String(meeting.id) : "";
  if (!meetingId) {
    throw new Error("Zoomミーティングの作成に失敗しました");
  }

  return {
    meetingId,
    passcode: meeting.password || meeting.passcode || "",
    autoRecording,
  };
}

async function zoomErrorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: string };
    const message = body.message?.trim();
    if (message && /cloud recording/i.test(message)) {
      return "このZoomアカウントではクラウド録画を付けられませんでした";
    }
    if (message && message.length <= 180) {
      return `Zoomミーティングの作成に失敗しました（${message}）`;
    }
  } catch {
    // Zoom が JSON 以外を返したときは汎用の文言にする
  }
  return "Zoomミーティングの作成に失敗しました";
}
