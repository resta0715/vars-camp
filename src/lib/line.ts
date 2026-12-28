import { createHmac, timingSafeEqual } from "crypto";

type LineIdentity = {
  provider?: string;
  id?: string;
  identity_data?: Record<string, unknown> | null;
};

type AuthUserLike = {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
  identities?: LineIdentity[] | null;
  app_metadata?: { provider?: string; providers?: string[] } | null;
};

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function isLineUserId(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("U") && value.length >= 20;
}

function isLineIdentity(identity: LineIdentity): boolean {
  const data = identity.identity_data ?? {};
  return (
    identity.provider === "line" ||
    identity.provider === "kakao" ||
    identity.provider === "custom:line" ||
    isLineUserId(identity.id) ||
    isLineUserId(data.user_id) ||
    isLineUserId(data.sub) ||
    isLineUserId(data.id)
  );
}

export function extractLineProfile(user: AuthUserLike): {
  lineUserId: string | null;
  displayName: string | null;
  picture: string | null;
  email: string | null;
} {
  const identity = user.identities?.find(isLineIdentity);
  const data = identity?.identity_data ?? {};
  const meta = user.user_metadata ?? {};

  const lineUserId =
    [data.user_id, data.sub, data.id, identity?.id].find(isLineUserId) ?? null;

  const displayName =
    asText(data.name) ||
    asText(data.display_name) ||
    asText(data.full_name) ||
    asText(meta.full_name) ||
    asText(meta.name) ||
    null;

  const picture =
    asText(data.picture) ||
    asText(data.picture_url) ||
    asText(data.avatar_url) ||
    asText(meta.avatar_url) ||
    asText(meta.picture) ||
    null;

  const email = asText(data.email) || asText(user.email) || asText(meta.email) || null;

  return { lineUserId, displayName, picture, email };
}

export function extractLineUserId(user: AuthUserLike): string | null {
  return extractLineProfile(user).lineUserId;
}

export { LINE_SUPABASE_PROVIDER } from "@/lib/line-auth-provider";

export function inferAuthProvider(user: AuthUserLike): "line" | "google" | "email" {
  const hasLine = Boolean(extractLineUserId(user) || user.identities?.some(isLineIdentity));
  const hasGoogle =
    Boolean(user.identities?.some((item) => item.provider === "google")) ||
    user.app_metadata?.provider === "google";
  if (hasGoogle) return "google";
  if (hasLine) return "line";
  return "email";
}

export type LineAudience = "viewer" | "instructor";

export function lineChannelSecret(audience: LineAudience = "viewer"): string | null {
  const value =
    audience === "instructor"
      ? process.env.LINE_INSTRUCTOR_CHANNEL_SECRET
      : process.env.LINE_CHANNEL_SECRET;
  return value?.trim() || null;
}

export function lineChannelAccessToken(audience: LineAudience = "viewer"): string | null {
  const value =
    audience === "instructor"
      ? process.env.LINE_INSTRUCTOR_CHANNEL_ACCESS_TOKEN
      : process.env.LINE_CHANNEL_ACCESS_TOKEN;
  return value?.trim() || null;
}

export function verifyLineSignature(
  rawBody: string,
  signature: string | null,
  audience: LineAudience = "viewer"
): boolean {
  const secret = lineChannelSecret(audience);
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("base64");
  const provided = Buffer.from(signature);
  const computed = Buffer.from(expected);
  if (provided.length !== computed.length) return false;
  return timingSafeEqual(provided, computed);
}

export async function fetchLineBotProfile(
  lineUserId: string,
  audience: LineAudience = "viewer"
): Promise<{
  displayName: string | null;
  pictureUrl: string | null;
  language: string | null;
} | null> {
  const token = lineChannelAccessToken(audience);
  if (!token || !isLineUserId(lineUserId)) return null;

  const response = await fetch(
    `https://api.line.me/v2/bot/profile/${encodeURIComponent(lineUserId)}`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
  );
  if (!response.ok) return null;

  const data = (await response.json()) as {
    displayName?: unknown;
    pictureUrl?: unknown;
    language?: unknown;
  };
  return {
    displayName: asText(data.displayName),
    pictureUrl: asText(data.pictureUrl),
    language: asText(data.language),
  };
}

type LinePushResult = { ok: true } | { ok: false; error: string };

type LineMessage = Record<string, unknown>;

export async function replyLineMessages(
  replyToken: string,
  messages: LineMessage[],
  audience: LineAudience = "viewer"
): Promise<LinePushResult> {
  const token = lineChannelAccessToken(audience);
  if (!token) {
    return {
      ok: false,
      error:
        audience === "instructor"
          ? "LINE_INSTRUCTOR_CHANNEL_ACCESS_TOKEN がありません"
          : "LINE_CHANNEL_ACCESS_TOKEN がありません",
    };
  }

  const response = await fetch("https://api.line.me/v2/bot/message/reply", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ replyToken, messages }),
  });

  if (!response.ok) {
    const body = await response.text();
    return { ok: false, error: body || `LINE ${response.status}` };
  }
  return { ok: true };
}

export async function pushLineText(
  lineUserId: string,
  text: string,
  audience: LineAudience = "viewer"
): Promise<LinePushResult> {
  const token = lineChannelAccessToken(audience);
  if (!token) {
    return {
      ok: false,
      error:
        audience === "instructor"
          ? "LINE_INSTRUCTOR_CHANNEL_ACCESS_TOKEN がありません"
          : "LINE_CHANNEL_ACCESS_TOKEN がありません",
    };
  }

  const response = await fetch("https://api.line.me/v2/bot/message/push", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      to: lineUserId,
      messages: [{ type: "text", text }],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    return { ok: false, error: body || `LINE ${response.status}` };
  }
  return { ok: true };
}

/** 公式LINEは一本。メニュー違いの友だちにも、先に受講者チャネルで送り、届かなければ講師チャネルを試す。 */
export async function pushLineTextToFriend(
  lineUserId: string,
  text: string
): Promise<LinePushResult> {
  const viewer = await pushLineText(lineUserId, text, "viewer");
  if (viewer.ok) return viewer;
  const instructor = await pushLineText(lineUserId, text, "instructor");
  if (instructor.ok) return instructor;
  return viewer;
}

export function annualRenewalAlertText(options: {
  name?: string | null;
  lastYmdJa: string;
  deadlineYmdJa: string;
}): string {
  const greet = options.name ? `${options.name}さん\n` : "";
  return (
    `${greet}【Vアカデミー】年会費の更新案内です。\n\n` +
    `登録日から起算した満期は ${options.lastYmdJa} です。年払いは自動更新されます。\n\n` +
    `プラン変更・解約は ${options.deadlineYmdJa} までにお手続きください。` +
    `期限を過ぎると、次の1年分が更新されます。\n\n` +
    `お手続きはマイページのお支払い管理からできます。`
  );
}
