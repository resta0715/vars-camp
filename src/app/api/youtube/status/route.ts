import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-request";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  hasYoutubeClientConfig,
  inspectYoutubeRefreshToken,
  probeYoutubeUploadApi,
  YOUTUBE_CHANNEL_EMAIL,
  youtubeRedirectUri,
} from "@/lib/youtube";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireAdmin();
  if ("error" in auth && auth.error) return auth.error;

  const body: {
    clientConfigured: boolean;
    redirectUri: string;
    channelEmail: string;
    connectedEmail: string | null;
    uploadReady: boolean;
    missingUploadScope: boolean;
    apiEnabled: boolean | null;
    apiDetail: string | null;
    pending: number;
    failed: number;
    lastError: string | null;
    storageReady: boolean;
  } = {
    clientConfigured: hasYoutubeClientConfig(),
    redirectUri: youtubeRedirectUri(),
    channelEmail: YOUTUBE_CHANNEL_EMAIL,
    connectedEmail: null,
    uploadReady: false,
    missingUploadScope: false,
    apiEnabled: null,
    apiDetail: null,
    pending: 0,
    failed: 0,
    lastError: null,
    storageReady: false,
  };

  try {
    const admin = createAdminClient();
    const { data: account, error: accountError } = await admin
      .from("youtube_account")
      .select("email, refresh_token")
      .eq("id", 1)
      .maybeSingle();
    if (accountError) {
      return NextResponse.json(body);
    }
    body.storageReady = true;
    body.connectedEmail = account?.email || null;

    if (account?.refresh_token && body.clientConfigured) {
      try {
        const inspected = await inspectYoutubeRefreshToken(account.refresh_token);
        body.uploadReady = inspected.uploadGranted;
        body.missingUploadScope = !inspected.uploadGranted;
        if (inspected.uploadGranted) {
          const probe = await probeYoutubeUploadApi(inspected.accessToken);
          body.apiEnabled = probe.apiEnabled;
          body.apiDetail = probe.detail === "ok" ? null : probe.detail;
          body.uploadReady = probe.apiEnabled !== false && inspected.uploadGranted;
        }
      } catch (err) {
        body.uploadReady = false;
        body.missingUploadScope = true;
        body.apiDetail = err instanceof Error ? err.message : "YouTubeの許可を確認できませんでした";
      }
    }

    const { data: jobs } = await admin
      .from("recording_uploads")
      .select("status, error, updated_at")
      .in("status", ["pending", "uploading", "failed"])
      .order("updated_at", { ascending: false })
      .limit(20);
    for (const job of jobs || []) {
      if (job.status === "pending" || job.status === "uploading") body.pending += 1;
      if (job.status === "failed") body.failed += 1;
      if (!body.lastError && job.error) body.lastError = job.error;
    }
  } catch {
    body.storageReady = false;
  }

  return NextResponse.json(body);
}
