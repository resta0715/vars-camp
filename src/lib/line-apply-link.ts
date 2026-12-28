import { createHmac, timingSafeEqual } from "crypto";
import { appOrigin } from "@/lib/jan-launch";

const TTL_MS = 7 * 24 * 60 * 60 * 1000;

function linkSecret(): string | null {
  return process.env.LINE_CHANNEL_SECRET?.trim() || null;
}

export function createInstructorApplyToken(lineUserId: string): string | null {
  const key = linkSecret();
  if (!key) return null;
  if (!lineUserId.startsWith("U") || lineUserId.length < 20) return null;
  const body = Buffer.from(
    JSON.stringify({ u: lineUserId, e: Date.now() + TTL_MS })
  ).toString("base64url");
  const sig = createHmac("sha256", key).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function readInstructorApplyToken(token: string): { lineUserId: string } | null {
  const key = linkSecret();
  if (!key) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!body || !sig) return null;
  const expected = createHmac("sha256", key).update(body).digest("base64url");
  const given = Buffer.from(sig);
  const computed = Buffer.from(expected);
  if (given.length !== computed.length || !timingSafeEqual(given, computed)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as {
      u?: unknown;
      e?: unknown;
    };
    if (typeof parsed.u !== "string" || !parsed.u.startsWith("U") || parsed.u.length < 20) {
      return null;
    }
    if (typeof parsed.e !== "number" || parsed.e < Date.now()) return null;
    return { lineUserId: parsed.u };
  } catch {
    return null;
  }
}

export function instructorApplyPath(token: string): string {
  return `/for-instructors/apply?line=${encodeURIComponent(token)}`;
}

export function instructorApplyUrl(token: string): string {
  return `${appOrigin()}${instructorApplyPath(token)}`;
}

export function joinUrlWithLineToken(token: string): string {
  return `${appOrigin()}/join?line=${encodeURIComponent(token)}`;
}

export function submissionLineUserId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const id = value.trim();
  if (!id.startsWith("U") || id.length < 20) return null;
  return id;
}

/** LINEログインのユーザーIDは、公式LINEの友だち行と完全一致するときだけ結ぶ。名前では結ばない。 */
export function shouldBindLoginToFollower(input: {
  loginLineUserId: string | null;
  followerLineUserId: string | null;
}): boolean {
  if (!input.loginLineUserId || !input.followerLineUserId) return false;
  return input.loginLineUserId === input.followerLineUserId;
}

export function isMissingLineUserColumn(error: {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
} | null): boolean {
  if (!error) return false;
  const blob = `${error.message || ""} ${error.details || ""} ${error.hint || ""}`.toLowerCase();
  if (!blob.includes("line_user_id")) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    blob.includes("does not exist") ||
    blob.includes("schema cache") ||
    blob.includes("could not find")
  );
}

export function isInstructorApplyText(text: string): boolean {
  const normalized = text.replace(/\s+/g, "");
  return normalized === "講師登録" || normalized === "講師として登録" || normalized === "講師申込";
}

export const LINE_FOLLOW_WELCOME =
  "友だち追加ありがとうございます。Vアカデミーです。\n\n" +
  "講師として登壇する方は、このトークに「講師登録」と送ってください。あなた専用の申込ページを返します。承認後に講師メニューへ切り替わり、サイトのアカウントとこのLINEが結びつきます。\n\n" +
  "研修を受ける方は、メニューの「登録」から進めます。";

export function instructorApplyReply(url: string): string {
  return (
    "講師申込は、このページから進めてください。リンクは7日間有効で、いまの公式LINEと結びついています。\n\n" +
    `${url}\n\n` +
    "承認されると、メニューが講師用に切り替わります。別のLINEログインは不要です。"
  );
}

export function joinMenuReply(url: string): string {
  return (
    "登録は、このページから選んでください。リンクは7日間有効で、いまの公式LINEと結びついています。\n\n" +
    `${url}\n\n` +
    "視聴者として学ぶ方は料金のページへ、講師として教える方は申込ページへ進めます。承認後に講師メニューへ切り替わります。"
  );
}
