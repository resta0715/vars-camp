import { randomBytes } from "crypto";
import { readdirSync, readFileSync } from "fs";
import path from "path";

/** アーカイブを上げる YouTube チャンネルの Gmail。これ以外では連携しない */
export const YOUTUBE_CHANNEL_EMAIL = "vars.v.akademi@gmail.com";

export const YOUTUBE_UPLOAD_SCOPE = "https://www.googleapis.com/auth/youtube.upload";
const EMAIL_SCOPE = "https://www.googleapis.com/auth/userinfo.email";
const CHUNK_BYTES = 8 * 1024 * 1024;
const MISSING_UPLOAD_SCOPE =
  "YouTubeのアップロード権限がありません。管理画面からつなぎ直してください";

type YoutubeClient = { clientId: string; clientSecret: string };

function youtubeClient(): YoutubeClient | null {
  const fromEnvId = process.env.YOUTUBE_CLIENT_ID?.trim();
  const fromEnvSecret = process.env.YOUTUBE_CLIENT_SECRET?.trim();
  if (fromEnvId && fromEnvSecret) {
    return { clientId: fromEnvId, clientSecret: fromEnvSecret };
  }

  const dir = path.join(process.cwd(), "secrets");
  let names: string[] = [];
  try {
    names = readdirSync(dir).filter((name) => name.endsWith(".json"));
  } catch {
    return null;
  }
  for (const name of names) {
    try {
      const raw = JSON.parse(readFileSync(path.join(dir, name), "utf8")) as {
        web?: { client_id?: string; client_secret?: string };
        installed?: { client_id?: string; client_secret?: string };
      };
      const block = raw.web || raw.installed;
      const clientId = block?.client_id?.trim();
      const clientSecret = block?.client_secret?.trim();
      if (clientId && clientSecret) return { clientId, clientSecret };
    } catch {
      continue;
    }
  }
  return null;
}

export function hasYoutubeClientConfig(): boolean {
  return youtubeClient() != null;
}

export function youtubeRedirectUri(): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}/api/youtube/callback`;
}

export function createYoutubeOAuthState(): string {
  return randomBytes(16).toString("hex");
}

export function youtubeAuthUrl(state: string): string {
  const client = youtubeClient();
  if (!client) {
    throw new Error("YouTubeのクライアントJSONがありません");
  }
  const params = new URLSearchParams({
    client_id: client.clientId,
    redirect_uri: youtubeRedirectUri(),
    response_type: "code",
    scope: `${YOUTUBE_UPLOAD_SCOPE} ${EMAIL_SCOPE}`,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "false",
    login_hint: YOUTUBE_CHANNEL_EMAIL,
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export async function exchangeYoutubeCode(code: string): Promise<{
  refreshToken: string;
  accessToken: string;
  email: string;
}> {
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: youtubeClient()!.clientId,
      client_secret: youtubeClient()!.clientSecret,
      redirect_uri: youtubeRedirectUri(),
      grant_type: "authorization_code",
    }),
  });
  const token = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    scope?: string;
    error?: string;
  };
  if (!tokenRes.ok || !token.access_token) {
    throw new Error("Googleの許可を確認できませんでした");
  }
  if (!token.refresh_token) {
    throw new Error("再アップロード用の許可が返りませんでした。Googleアカウントのアプリ連携を外して、もう一度許可してください");
  }

  const granted = await youtubeGrantedScopes(token.access_token, token.scope);
  if (!granted.uploadGranted) {
    throw new Error(MISSING_UPLOAD_SCOPE);
  }

  const profileRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  const profile = (await profileRes.json()) as { email?: string };
  const email = profile.email?.trim().toLowerCase() || "";
  if (email !== YOUTUBE_CHANNEL_EMAIL) {
    throw new Error(`連携できるのは ${YOUTUBE_CHANNEL_EMAIL} だけです`);
  }

  return {
    refreshToken: token.refresh_token,
    accessToken: token.access_token,
    email,
  };
}

export function youtubeScopesIncludeUpload(scope: string | null | undefined): boolean {
  return (scope || "")
    .split(/\s+/)
    .map((item) => item.trim())
    .includes(YOUTUBE_UPLOAD_SCOPE);
}

export function isYoutubeUploadScopeError(message: string): boolean {
  return /アップロード権限がありません|insufficient authentication scopes|insufficientPermissions/i.test(
    message
  );
}

async function youtubeGrantedScopes(
  accessToken: string,
  scopeFromToken?: string
): Promise<{ scope: string; uploadGranted: boolean }> {
  if (youtubeScopesIncludeUpload(scopeFromToken)) {
    return { scope: scopeFromToken || "", uploadGranted: true };
  }

  const infoRes = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
  );
  const info = (await infoRes.json()) as { scope?: string };
  const scope = info.scope || scopeFromToken || "";
  return { scope, uploadGranted: youtubeScopesIncludeUpload(scope) };
}

export async function inspectYoutubeRefreshToken(refreshToken: string): Promise<{
  accessToken: string;
  scope: string;
  uploadGranted: boolean;
}> {
  const refreshed = await refreshYoutubeAccessToken(refreshToken);
  const granted = await youtubeGrantedScopes(refreshed.accessToken, refreshed.scope);
  return {
    accessToken: refreshed.accessToken,
    scope: granted.scope,
    uploadGranted: granted.uploadGranted,
  };
}

export async function youtubeAccessToken(refreshToken: string): Promise<string> {
  const inspected = await inspectYoutubeRefreshToken(refreshToken);
  if (!inspected.uploadGranted) {
    throw new Error(MISSING_UPLOAD_SCOPE);
  }
  return inspected.accessToken;
}

async function refreshYoutubeAccessToken(refreshToken: string): Promise<{
  accessToken: string;
  scope: string;
}> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: youtubeClient()!.clientId,
      client_secret: youtubeClient()!.clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const data = (await res.json()) as { access_token?: string; scope?: string };
  if (!res.ok || !data.access_token) {
    throw new Error("YouTubeのログインが切れています。管理画面からつなぎ直してください");
  }
  return { accessToken: data.access_token, scope: data.scope || "" };
}

/** アップロード権限があるトークンで、YouTube Data API が使えるかを見る。動画は作らない。 */
export async function probeYoutubeUploadApi(accessToken: string): Promise<{
  apiEnabled: boolean | null;
  detail: string;
}> {
  const res = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": "video/mp4",
        "X-Upload-Content-Length": "0",
      },
      body: JSON.stringify({}),
    }
  );
  if (res.ok) {
    try {
      await res.body?.cancel();
    } catch {
      // 確認用の途中応答は破棄する
    }
    return { apiEnabled: true, detail: "ok" };
  }

  try {
    const body = (await res.json()) as {
      error?: { message?: string; errors?: { reason?: string }[]; status?: string };
    };
    const reason = `${body.error?.errors?.[0]?.reason || ""} ${body.error?.message || ""} ${body.error?.status || ""}`;
    if (/accessNotConfigured|has not been used|is disabled/i.test(reason)) {
      return { apiEnabled: false, detail: "YouTube Data API が無効です" };
    }
    if (/insufficientPermissions|insufficient authentication scopes/i.test(reason)) {
      return { apiEnabled: null, detail: MISSING_UPLOAD_SCOPE };
    }
    if (/youtubeSignupRequired|youtube\.signup/i.test(reason)) {
      return { apiEnabled: true, detail: "このGoogleアカウントにYouTubeチャンネルがありません" };
    }
    if (res.status === 400) {
      return { apiEnabled: true, detail: "ok" };
    }
    return { apiEnabled: null, detail: body.error?.message?.trim() || "YouTube APIを確認できませんでした" };
  } catch {
    return { apiEnabled: res.status === 400 ? true : null, detail: "YouTube APIを確認できませんでした" };
  }
}

export function youtubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export async function uploadUnlistedMp4(input: {
  accessToken: string;
  title: string;
  description: string;
  byteLength: number;
  source: ReadableStream<Uint8Array>;
}): Promise<string> {
  if (input.byteLength <= 0) {
    throw new Error("録画ファイルのサイズが分かりません");
  }

  const start = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": "video/mp4",
        "X-Upload-Content-Length": String(input.byteLength),
      },
      body: JSON.stringify({
        snippet: {
          title: input.title.trim().slice(0, 100) || "Vアカデミー講習",
          description: input.description.trim().slice(0, 5000),
          categoryId: "27",
        },
        status: {
          privacyStatus: "unlisted",
          embeddable: true,
          selfDeclaredMadeForKids: false,
          publicStatsViewable: false,
        },
      }),
    }
  );
  if (!start.ok) {
    throw new Error(await youtubeFailure(start));
  }
  const location = start.headers.get("location");
  if (!location) {
    throw new Error("YouTubeのアップロード先を取得できませんでした");
  }

  const reader = input.source.getReader();
  const pending: Uint8Array[] = [];
  let pendingLen = 0;
  let offset = 0;

  const take = async (size: number): Promise<Uint8Array | null> => {
    while (pendingLen < size) {
      const next = await reader.read();
      if (next.done) break;
      if (next.value?.byteLength) {
        pending.push(next.value);
        pendingLen += next.value.byteLength;
      }
    }
    if (pendingLen === 0) return null;
    const length = Math.min(size, pendingLen);
    const out = new Uint8Array(length);
    let filled = 0;
    while (filled < length) {
      const head = pending[0];
      const need = length - filled;
      if (head.byteLength <= need) {
        out.set(head, filled);
        filled += head.byteLength;
        pending.shift();
      } else {
        out.set(head.subarray(0, need), filled);
        pending[0] = head.subarray(need);
        filled += need;
      }
    }
    pendingLen -= length;
    return out;
  };

  try {
    while (offset < input.byteLength) {
      const remaining = input.byteLength - offset;
      const size = Math.min(CHUNK_BYTES, remaining);
      const bytes = await take(size);
      if (!bytes || bytes.byteLength !== size) {
        throw new Error("Zoomの録画データが途中で切れました");
      }
      const end = offset + bytes.byteLength - 1;
      const put = await fetch(location, {
        method: "PUT",
        headers: {
          "Content-Length": String(bytes.byteLength),
          "Content-Range": `bytes ${offset}-${end}/${input.byteLength}`,
        },
        body: Buffer.from(bytes),
      });
      if (put.status === 308) {
        const range = put.headers.get("range");
        try {
          await put.body?.cancel();
        } catch {
          // 途中応答の破棄に失敗しても、次のチャンクは送る
        }
        const match = range?.match(/bytes=0-(\d+)/);
        const received = match ? Number(match[1]) + 1 : offset + bytes.byteLength;
        if (received !== offset + bytes.byteLength) {
          throw new Error("YouTubeへのアップロードが途中でずれました");
        }
        offset = received;
        continue;
      }
      if (!put.ok) {
        throw new Error(await youtubeFailure(put));
      }
      const data = (await put.json()) as { id?: string };
      if (!data.id) {
        throw new Error("YouTubeの動画IDを取得できませんでした");
      }
      return data.id;
    }
  } finally {
    reader.releaseLock();
  }

  throw new Error("YouTubeへのアップロードが完了しませんでした");
}

export function isYoutubeQuotaError(message: string): boolean {
  return /quota|uploadLimitExceeded|dailyLimitExceeded|1日のアップロード上限/.test(message);
}

async function youtubeFailure(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as {
      error?: { message?: string; errors?: { reason?: string }[] };
    };
    const reason = body.error?.errors?.[0]?.reason || "";
    if (/quota|uploadLimitExceeded|dailyLimitExceeded/i.test(reason + (body.error?.message || ""))) {
      return "YouTubeの1日のアップロード上限に達しました";
    }
    if (/insufficientPermissions|insufficient authentication scopes/i.test(reason + (body.error?.message || ""))) {
      return MISSING_UPLOAD_SCOPE;
    }
    const message = body.error?.message?.trim();
    if (message && message.length <= 180) return message;
  } catch {
    // JSON 以外はそのまま短い文言にする
  }
  return "YouTubeへのアップロードに失敗しました";
}
