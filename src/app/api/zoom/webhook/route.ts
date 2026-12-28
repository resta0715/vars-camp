import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { enqueueCloudRecording, kickRecordingUpload } from "@/lib/recording-publish";
import type { ZoomRecordingObject } from "@/lib/zoom-recording";

export const runtime = "nodejs";
export const maxDuration = 300;

const ACKED_EVENTS = new Set([
  "meeting.ended",
  "meeting.participant_joined",
  "recording.completed",
]);

function hmacSha256Hex(secret: string, value: string): string {
  return createHmac("sha256", secret).update(value).digest("hex");
}

function signaturesMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function verifyZoomSignature(
  rawBody: string,
  timestamp: string | null,
  signature: string | null,
  secret: string
): boolean {
  if (!timestamp || !signature) return false;
  const expected = `v0=${hmacSha256Hex(secret, `v0:${timestamp}:${rawBody}`)}`;
  return signaturesMatch(signature, expected);
}

export async function POST(request: Request) {
  const secret = process.env.ZOOM_WEBHOOK_SECRET_TOKEN?.trim();
  const rawBody = await request.text();

  let body: {
    event?: string;
    payload?: { plainToken?: string; object?: ZoomRecordingObject };
  };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  if (secret) {
    const valid = verifyZoomSignature(
      rawBody,
      request.headers.get("x-zm-request-timestamp"),
      request.headers.get("x-zm-signature"),
      secret
    );
    if (!valid) {
      return NextResponse.json({ error: "invalid signature" }, { status: 401 });
    }
  }

  if (body.event === "endpoint.url_validation") {
    const plainToken = body.payload?.plainToken;
    if (!plainToken || typeof plainToken !== "string") {
      return NextResponse.json({ error: "missing plainToken" }, { status: 400 });
    }
    if (!secret) {
      console.error("[zoom webhook] CRC received but ZOOM_WEBHOOK_SECRET_TOKEN is not set");
      return NextResponse.json({ error: "webhook secret not configured" }, { status: 500 });
    }
    return NextResponse.json({
      plainToken,
      encryptedToken: hmacSha256Hex(secret, plainToken),
    });
  }

  const event = typeof body.event === "string" ? body.event : "unknown";
  const meetingId = body.payload?.object?.id;
  console.log(
    "[zoom webhook]",
    event,
    ACKED_EVENTS.has(event) ? "acked" : "ignored",
    meetingId ? `meeting=${meetingId}` : ""
  );

  if (event === "recording.completed") {
    try {
      const queued = await enqueueCloudRecording(body.payload?.object);
      console.log("[zoom webhook] recording queued", queued);
      if (queued > 0) await kickRecordingUpload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "recording save failed";
      console.error("[zoom webhook] recording save failed", message);
      return NextResponse.json({ error: "recording save failed" }, { status: 500 });
    }
  }

  return NextResponse.json({ received: true });
}
