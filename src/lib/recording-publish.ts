import { waitUntil } from "@vercel/functions";
import { allowsArchive } from "@/lib/instructor-application";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isZoomRecordingUrl,
  pickZoomMp4,
  saveSeminarCloudRecording,
  zoomRecordingWatchUrl,
  type ZoomRecordingFile,
  type ZoomRecordingObject,
} from "@/lib/zoom-recording";
import { extractMeetingNumber, getZoomAccessToken } from "@/lib/zoom-s2s";
import {
  hasYoutubeClientConfig,
  inspectYoutubeRefreshToken,
  isYoutubeQuotaError,
  isYoutubeUploadScopeError,
  uploadUnlistedMp4,
  youtubeAccessToken,
  youtubeWatchUrl,
} from "@/lib/youtube";

const MAX_ATTEMPTS = 3;
const STALE_UPLOAD_MS = 15 * 60 * 1000;

type UploadJob = {
  id: string;
  seminar_id: string;
  zoom_meeting_id: string;
  zoom_file_id: string;
  download_url: string;
  file_size: number | null;
  title: string;
  status: string;
  attempts: number;
};

export async function enqueueCloudRecording(
  object: ZoomRecordingObject | undefined
): Promise<number> {
  const meetingId = object?.id != null ? String(object.id) : "";
  const target = extractMeetingNumber(meetingId);
  if (!target) return 0;

  const admin = createAdminClient();
  const { data: seminars, error } = await admin
    .from("seminars")
    .select("id, title, recording_url, zoom_meeting_id, instructor_id")
    .not("zoom_meeting_id", "is", null);
  if (error) throw new Error(error.message);

  const matches = (seminars || []).filter(
    (row) => extractMeetingNumber(row.zoom_meeting_id) === target
  );
  if (matches.length === 0) return 0;

  const instructorIds = Array.from(
    new Set(matches.map((row) => row.instructor_id).filter(Boolean))
  );
  const { data: profiles } = instructorIds.length
    ? await admin.from("profiles").select("id, archive_permission").in("id", instructorIds)
    : { data: [] };
  const allowed = new Set(
    (profiles || []).filter((row) => allowsArchive(row.archive_permission)).map((row) => row.id)
  );
  const publishable = matches.filter((row) => allowed.has(row.instructor_id));
  if (publishable.length === 0) return 0;

  const alreadyOnYoutube = publishable.every(
    (row) => row.recording_url && !isZoomRecordingUrl(row.recording_url)
  );
  if (alreadyOnYoutube && publishable.some((row) => row.recording_url)) return 0;

  const watchUrl = object ? zoomRecordingWatchUrl(object) : null;
  if (watchUrl) {
    await saveSeminarCloudRecording(target, watchUrl);
  }

  const file = pickZoomMp4(object?.recording_files);
  if (!file) return 0;

  const seminar = publishable[0];
  const { error: insertError } = await admin.from("recording_uploads").insert({
    seminar_id: seminar.id,
    zoom_meeting_id: target,
    zoom_file_id: file.fileId,
    download_url: file.downloadUrl,
    file_size: file.fileSize,
    title: seminar.title?.trim() || "Vアカデミー講習",
    status: "pending",
  });
  if (insertError && insertError.code !== "23505") {
    throw new Error(insertError.message);
  }
  return insertError ? 0 : 1;
}

const QUEUE_BUDGET_MS = 240_000;

export function kickRecordingUpload(): void {
  const task = processRecordingUploadQueue()
    .then((result) => {
      if (result.status === "failed") {
        console.error("[youtube upload]", result.detail || "failed");
      }
    })
    .catch((err) => {
      console.error(
        "[youtube upload] kick failed",
        err instanceof Error ? err.message : "failed"
      );
    });
  waitUntil(task);
}

export async function processRecordingUploadQueue(): Promise<{
  status: "idle" | "done" | "failed" | "skipped";
  detail?: string;
  processed?: number;
}> {
  const deadline = Date.now() + QUEUE_BUDGET_MS;
  let processed = 0;
  let last: { status: "idle" | "done" | "failed" | "skipped"; detail?: string } = {
    status: "idle",
  };
  while (Date.now() < deadline) {
    last = await processNextRecordingUpload();
    processed += 1;
    if (last.status !== "done") break;
  }
  return processed > 1 ? { ...last, processed } : last;
}

export async function processNextRecordingUpload(): Promise<{
  status: "idle" | "done" | "failed" | "skipped";
  detail?: string;
}> {
  if (!hasYoutubeClientConfig()) {
    return { status: "skipped", detail: "YouTubeのクライアントが未設定です" };
  }

  const admin = createAdminClient();
  const { data: account, error: accountError } = await admin
    .from("youtube_account")
    .select("refresh_token, email")
    .eq("id", 1)
    .maybeSingle();
  if (accountError) {
    if (/relation|does not exist|schema cache/i.test(accountError.message)) {
      return { status: "skipped", detail: "storage" };
    }
    throw new Error(accountError.message);
  }
  if (!account?.refresh_token) {
    return { status: "skipped", detail: "YouTubeが未連携です" };
  }

  try {
    const inspected = await inspectYoutubeRefreshToken(account.refresh_token);
    if (!inspected.uploadGranted) {
      return {
        status: "skipped",
        detail: "YouTubeのアップロード権限がありません。管理画面からつなぎ直してください",
      };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "YouTubeのログインが切れています";
    return { status: "skipped", detail: message };
  }

  const job = await claimNextJob(admin);
  if (!job) return { status: "idle" };

  try {
    const { data: seminar } = await admin
      .from("seminars")
      .select("id, title, recording_url, instructor_id")
      .eq("id", job.seminar_id)
      .maybeSingle();
    if (seminar?.recording_url && !isZoomRecordingUrl(seminar.recording_url)) {
      await finishJob(admin, job.id, "done", null);
      return { status: "done", detail: "already" };
    }

    const { data: profile } = seminar?.instructor_id
      ? await admin
          .from("profiles")
          .select("archive_permission")
          .eq("id", seminar.instructor_id)
          .maybeSingle()
      : { data: null };
    if (!allowsArchive(profile?.archive_permission)) {
      await finishJob(admin, job.id, "failed", "アーカイブ不可のため見送り", MAX_ATTEMPTS);
      return { status: "skipped", detail: "archive-off" };
    }

    const file = await freshMp4(job);
    const downloaded = await openZoomFile(file.downloadUrl);
    const byteLength = downloaded.byteLength || file.fileSize || job.file_size || 0;
    const accessToken = await youtubeAccessToken(account.refresh_token);
    const title = seminar?.title?.trim() || job.title;
    const videoId = await uploadUnlistedMp4({
      accessToken,
      title,
      description: `${title}\n\nVアカデミーの講習アーカイブです。限定公開です。`,
      byteLength,
      source: downloaded.stream,
    });
    const saved = await saveSeminarCloudRecording(job.zoom_meeting_id, youtubeWatchUrl(videoId));
    await admin
      .from("recording_uploads")
      .update({
        status: "done",
        youtube_video_id: videoId,
        error: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);
    return { status: "done", detail: saved ? videoId : "saved-zero" };
  } catch (err) {
    const message = err instanceof Error ? err.message : "アップロードに失敗しました";
    if (isYoutubeQuotaError(message) || isYoutubeUploadScopeError(message)) {
      await admin
        .from("recording_uploads")
        .update({
          status: "pending",
          error: message.slice(0, 300),
          attempts: Math.max(0, job.attempts - 1),
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      return { status: "failed", detail: message };
    }
    await finishJob(admin, job.id, "failed", message.slice(0, 300));
    return { status: "failed", detail: message };
  }
}

async function claimNextJob(admin: ReturnType<typeof createAdminClient>): Promise<UploadJob | null> {
  const staleBefore = Date.now() - STALE_UPLOAD_MS;
  const { data: rows, error } = await admin
    .from("recording_uploads")
    .select("id, seminar_id, zoom_meeting_id, zoom_file_id, download_url, file_size, title, status, attempts, updated_at, error")
    .in("status", ["pending", "failed", "uploading"])
    .order("created_at", { ascending: true })
    .limit(20);
  if (error) throw new Error(error.message);

  const row = (rows || []).find((item) => {
    if (item.status === "uploading") {
      const updated = item.updated_at ? new Date(item.updated_at).getTime() : 0;
      if (updated > staleBefore) return false;
    }
    if (
      item.status === "failed" &&
      item.attempts >= MAX_ATTEMPTS &&
      !isYoutubeUploadScopeError(item.error || "")
    ) {
      return false;
    }
    if (item.status === "pending" && isYoutubeQuotaError(item.error || "")) {
      const updated = item.updated_at ? new Date(item.updated_at).getTime() : 0;
      if (Date.now() - updated < 12 * 60 * 60 * 1000) return false;
    }
    return true;
  });
  if (!row) return null;

  const nextAttempts = row.status === "uploading" ? row.attempts : row.attempts + 1;
  const { data: claimed, error: claimError } = await admin
    .from("recording_uploads")
    .update({
      status: "uploading",
      attempts: nextAttempts,
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id)
    .eq("status", row.status)
    .select("id, seminar_id, zoom_meeting_id, zoom_file_id, download_url, file_size, title, status, attempts")
    .maybeSingle();
  if (claimError) throw new Error(claimError.message);
  return (claimed as UploadJob | null) ?? null;
}

async function finishJob(
  admin: ReturnType<typeof createAdminClient>,
  id: string,
  status: "done" | "failed",
  error: string | null,
  attempts?: number
) {
  await admin
    .from("recording_uploads")
    .update({
      status,
      error,
      ...(attempts != null ? { attempts } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
}

async function freshMp4(job: UploadJob): Promise<{
  downloadUrl: string;
  fileSize: number | null;
}> {
  try {
    const token = await getZoomAccessToken();
    const res = await fetch(
      `https://api.zoom.us/v2/meetings/${encodeURIComponent(job.zoom_meeting_id)}/recordings`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (res.ok) {
      const body = (await res.json()) as { recording_files?: ZoomRecordingFile[] };
      const match = (body.recording_files || []).find((file) => String(file.id) === job.zoom_file_id);
      const picked = match?.download_url ? {
        fileId: job.zoom_file_id,
        downloadUrl: match.download_url,
        fileSize: Number(match.file_size) > 0 ? Number(match.file_size) : null,
      } : pickZoomMp4(body.recording_files);
      if (picked?.downloadUrl) {
        return { downloadUrl: picked.downloadUrl, fileSize: picked.fileSize };
      }
    }
  } catch (err) {
    console.error(
      "[youtube upload] refresh recording failed",
      err instanceof Error ? err.message : "zoom"
    );
  }
  return { downloadUrl: job.download_url, fileSize: job.file_size };
}

async function openZoomFile(downloadUrl: string): Promise<{
  stream: ReadableStream<Uint8Array>;
  byteLength: number;
}> {
  const token = await getZoomAccessToken();
  const res = await fetchZoomDownload(downloadUrl, token);
  if (!res.ok || !res.body) {
    await res.body?.cancel()?.catch(() => undefined);
    throw new Error("Zoomの録画ファイルを取得できませんでした");
  }
  const type = (res.headers.get("content-type") || "").toLowerCase();
  if (type.includes("application/json") || type.startsWith("text/")) {
    await res.body.cancel().catch(() => undefined);
    throw new Error("Zoomの録画ファイルを取得できませんでした");
  }
  const length = Number(res.headers.get("content-length"));
  return {
    stream: res.body,
    byteLength: Number.isFinite(length) && length > 0 ? length : 0,
  };
}

function isZoomHost(raw: string): boolean {
  try {
    return /(^|\.)zoom\.us$/i.test(new URL(raw).hostname);
  } catch {
    return false;
  }
}

/** 最初の zoom.us だけトークンを付ける。転送先の署名付きURLはクエリを変えない。 */
async function fetchZoomDownload(downloadUrl: string, token: string): Promise<Response> {
  let current = downloadUrl;
  let first = true;
  let res: Response | null = null;
  for (let hop = 0; hop < 5; hop += 1) {
    let target = current;
    const opening = first;
    if (first) {
      let url: URL;
      try {
        url = new URL(current);
      } catch {
        throw new Error("Zoomの録画ファイルを取得できませんでした");
      }
      if (!isZoomHost(current)) throw new Error("Zoomの録画ファイルを取得できませんでした");
      url.searchParams.set("access_token", token);
      target = url.toString();
      first = false;
    }
    res = await fetch(target, {
      redirect: "manual",
      headers: opening ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (res.status < 300 || res.status >= 400) break;
    const location = res.headers.get("location");
    await res.body?.cancel()?.catch(() => undefined);
    if (!location) throw new Error("Zoomの録画ファイルを取得できませんでした");
    const next = new URL(location, target);
    if (!location.includes("access_token=") && next.searchParams.get("access_token") === token) {
      next.searchParams.delete("access_token");
    }
    current = next.toString();
  }
  if (!res) throw new Error("Zoomの録画ファイルを取得できませんでした");
  return res;
}
