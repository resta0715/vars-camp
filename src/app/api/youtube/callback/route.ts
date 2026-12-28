import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireAdmin } from "@/lib/admin-request";
import { createAdminClient } from "@/lib/supabase/admin";
import { exchangeYoutubeCode, YOUTUBE_CHANNEL_EMAIL } from "@/lib/youtube";

export const runtime = "nodejs";

function back(query: string) {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  return NextResponse.redirect(`${base}/admin/seminars?${query}`);
}

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth && auth.error) return auth.error;

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");
  const cookieStore = await cookies();
  const expected = cookieStore.get("youtube_oauth_state")?.value;
  cookieStore.delete("youtube_oauth_state");

  if (oauthError === "access_denied") return back("youtube=blocked");
  if (oauthError) return back("youtube=denied");
  if (!code || !state || !expected || state !== expected) return back("youtube=state");

  try {
    const linked = await exchangeYoutubeCode(code);
    const admin = createAdminClient();
    const { error } = await admin.from("youtube_account").upsert({
      id: 1,
      email: linked.email,
      refresh_token: linked.refreshToken,
      connected_at: new Date().toISOString(),
    });
    if (error) {
      console.error("[youtube connect]", error.message);
      return back("youtube=save");
    }
    await admin
      .from("recording_uploads")
      .update({
        status: "pending",
        error: null,
        attempts: 0,
        updated_at: new Date().toISOString(),
      })
      .in("status", ["failed", "pending"]);
    return back("youtube=connected");
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message.includes(YOUTUBE_CHANNEL_EMAIL)) return back("youtube=wrong-account");
    if (message.includes("再アップロード")) return back("youtube=no-refresh");
    if (message.includes("アップロード権限")) return back("youtube=no-upload");
    console.error("[youtube connect]", message || "failed");
    return back("youtube=failed");
  }
}
