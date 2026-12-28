import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireAdmin } from "@/lib/admin-request";
import { createYoutubeOAuthState, hasYoutubeClientConfig, youtubeAuthUrl } from "@/lib/youtube";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireAdmin();
  if ("error" in auth && auth.error) return auth.error;
  if (!hasYoutubeClientConfig()) {
    return NextResponse.json(
      { error: "YOUTUBE_CLIENT_ID と YOUTUBE_CLIENT_SECRET が未設定です" },
      { status: 503 }
    );
  }

  const state = createYoutubeOAuthState();
  const cookieStore = await cookies();
  cookieStore.set("youtube_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10,
  });

  return NextResponse.redirect(youtubeAuthUrl(state));
}
