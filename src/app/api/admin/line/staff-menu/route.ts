import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-request";
import { applyVarsStaffLineMenu } from "@/lib/line-staff-menu";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth && auth.error) return auth.error;

  let mode: "viewer" | "restore" = "viewer";
  try {
    const body = (await request.json()) as { mode?: string };
    if (body.mode === "restore") mode = "restore";
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  try {
    const result = await applyVarsStaffLineMenu(mode);
    return NextResponse.json({
      ok: true,
      enabled: result.enabled,
      switched: result.switched.map((row) => ({
        name: row.name,
        ok: row.ok,
        error: row.error,
      })),
      skipped: result.skipped,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "切り替えに失敗しました";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
