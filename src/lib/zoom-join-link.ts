export type AdminZoomJoinLink = {
  url: string;
  passcode: string | null;
  source: "saved_url" | "meeting_id";
};

function isHttpUrl(value: string): boolean {
  return /^https?:\/\/\S+$/i.test(value);
}

function meetingNumberFromId(raw: string | null | undefined): string {
  const trimmed = raw?.trim() || "";
  if (!trimmed || !/^\d[\d\s]*$/.test(trimmed)) return "";
  return trimmed.replace(/\s/g, "");
}

export function resolveAdminZoomJoin(input: {
  zoom_url?: string | null;
  zoom_meeting_id?: string | null;
  zoom_passcode?: string | null;
}): AdminZoomJoinLink | null {
  const savedUrl = input.zoom_url?.trim() || "";
  const meetingId = input.zoom_meeting_id?.trim() || "";
  const passcode = input.zoom_passcode?.trim() || null;

  if (isHttpUrl(savedUrl)) {
    return { url: savedUrl, passcode, source: "saved_url" };
  }

  if (isHttpUrl(meetingId)) {
    return { url: meetingId, passcode, source: "saved_url" };
  }

  const fromMeetingId = meetingNumberFromId(meetingId);
  if (fromMeetingId) {
    return {
      url: `https://zoom.us/j/${fromMeetingId}`,
      passcode,
      source: "meeting_id",
    };
  }

  const fromUrlField = meetingNumberFromId(savedUrl);
  if (fromUrlField) {
    return {
      url: `https://zoom.us/j/${fromUrlField}`,
      passcode,
      source: "meeting_id",
    };
  }

  return null;
}
