import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-request";
import { processRecordingUploadQueue } from "@/lib/recording-publish";

export const runtime = "nodejs";
export const maxDuration = 300;

function cronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

export async function POST(request: Request) {
  if (!cronAuthorized(request)) {
    const auth = await requireAdmin();
    if ("error" in auth && auth.error) return auth.error;
  }

  try {
    const result = await processRecordingUploadQueue();
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "アップロードに失敗しました";
    console.error("[youtube upload]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return POST(request);
}
