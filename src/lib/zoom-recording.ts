import type { SupabaseClient } from "@supabase/supabase-js";
import { allowsArchive } from "@/lib/instructor-application";
import { createAdminClient } from "@/lib/supabase/admin";
import { extractMeetingNumber } from "@/lib/zoom-s2s";

const MP4_ORDER = [
  "shared_screen_with_speaker_view",
  "shared_screen_with_gallery_view",
  "active_speaker",
  "gallery_view",
  "shared_screen",
];

export type ZoomRecordingFile = {
  id?: string;
  file_type?: string;
  recording_type?: string;
  play_url?: string;
  download_url?: string;
  file_size?: number;
  status?: string;
};

export type ZoomRecordingObject = {
  id?: number | string;
  share_url?: string;
  recording_play_passcode?: string;
  recording_files?: ZoomRecordingFile[];
};

export async function instructorAllowsArchive(
  supabase: SupabaseClient,
  instructorId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("profiles")
    .select("archive_permission")
    .eq("id", instructorId)
    .maybeSingle();
  return allowsArchive(data?.archive_permission);
}

function withPlayPasscode(url: string, passcode: string | undefined): string {
  const pwd = passcode?.trim();
  if (!pwd || /[?&]pwd=/.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}pwd=${encodeURIComponent(pwd)}`;
}

export function zoomRecordingWatchUrl(object: ZoomRecordingObject): string | null {
  const share = object.share_url?.trim();
  if (share) return withPlayPasscode(share, object.recording_play_passcode);

  const mp4s = (object.recording_files || []).filter((file) => {
    const type = (file.file_type || "").toUpperCase();
    const status = (file.status || "completed").toLowerCase();
    return type === "MP4" && status === "completed" && !!file.play_url?.trim();
  });
  if (mp4s.length === 0) return null;

  mp4s.sort((a, b) => {
    const ai = MP4_ORDER.indexOf(a.recording_type || "");
    const bi = MP4_ORDER.indexOf(b.recording_type || "");
    return (ai === -1 ? MP4_ORDER.length : ai) - (bi === -1 ? MP4_ORDER.length : bi);
  });
  return withPlayPasscode(mp4s[0].play_url!.trim(), object.recording_play_passcode);
}

export function pickZoomMp4(files: ZoomRecordingFile[] | undefined): {
  fileId: string;
  downloadUrl: string;
  fileSize: number | null;
} | null {
  const mp4s = (files || []).filter((file) => {
    const type = (file.file_type || "").toUpperCase();
    const status = (file.status || "completed").toLowerCase();
    return type === "MP4" && status === "completed" && !!file.download_url?.trim() && !!file.id;
  });
  if (mp4s.length === 0) return null;
  mp4s.sort((a, b) => {
    const ai = MP4_ORDER.indexOf(a.recording_type || "");
    const bi = MP4_ORDER.indexOf(b.recording_type || "");
    return (ai === -1 ? MP4_ORDER.length : ai) - (bi === -1 ? MP4_ORDER.length : bi);
  });
  const best = mp4s[0];
  const size = Number(best.file_size);
  return {
    fileId: String(best.id),
    downloadUrl: best.download_url!.trim(),
    fileSize: Number.isFinite(size) && size > 0 ? size : null,
  };
}

export function isZoomRecordingUrl(url: string | null | undefined): boolean {
  return !!url && /zoom\.us\/rec\//i.test(url);
}

/** 手入力の YouTube 等は残す。空、または以前の Zoom 録画だけ上書きする */
export function shouldStoreZoomRecording(existing: string | null | undefined): boolean {
  const current = existing?.trim() || "";
  if (!current) return true;
  return isZoomRecordingUrl(current);
}

export async function saveSeminarCloudRecording(
  meetingId: string,
  watchUrl: string
): Promise<number> {
  const target = extractMeetingNumber(meetingId);
  if (!target || !watchUrl.trim()) return 0;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("seminars")
    .select("id, recording_url, zoom_meeting_id, instructor_id")
    .not("zoom_meeting_id", "is", null);
  if (error) throw new Error(error.message);

  const rows = (data || []).filter(
    (row) =>
      extractMeetingNumber(row.zoom_meeting_id) === target &&
      shouldStoreZoomRecording(row.recording_url)
  );
  if (rows.length === 0) return 0;

  const instructorIds = Array.from(
    new Set(rows.map((row) => row.instructor_id).filter(Boolean))
  );
  const { data: profiles, error: profileError } = instructorIds.length
    ? await admin.from("profiles").select("id, archive_permission").in("id", instructorIds)
    : { data: [], error: null };
  if (profileError) throw new Error(profileError.message);
  const allowed = new Set(
    (profiles || []).filter((row) => allowsArchive(row.archive_permission)).map((row) => row.id)
  );
  const ids = rows.filter((row) => allowed.has(row.instructor_id)).map((row) => row.id);
  if (ids.length === 0) return 0;

  const { error: updateError } = await admin
    .from("seminars")
    .update({ recording_url: watchUrl })
    .in("id", ids);
  if (updateError) throw new Error(updateError.message);
  return ids.length;
}
