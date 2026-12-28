import { NextResponse } from "next/server";
import { handleLineWebhook } from "@/lib/line-webhook";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ ok: true, service: "line-webhook", audience: "instructor" });
}

export async function POST(request: Request) {
  return handleLineWebhook(request, "instructor");
}
