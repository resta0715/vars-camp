import { NextRequest, NextResponse } from "next/server";
import { canAccessAdmin } from "@/lib/admin-access";
import { pushLineTextToFriend } from "@/lib/line";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const TEXT_MAX = 5000;

type SendMode = "one" | "filter" | "all";
type AudienceFilter = "all" | "viewer" | "instructor";
type LinkFilter = "any" | "linked" | "unlinked";

function collectLineUserIds(body: { lineUserIds?: unknown; lineUserId?: unknown }): string[] {
  const raw: unknown[] = [];
  if (Array.isArray(body.lineUserIds)) raw.push(...body.lineUserIds);
  if (typeof body.lineUserId === "string") raw.push(body.lineUserId);
  const ids: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const id = item.trim();
    if (!id.startsWith("U") || id.length > 64) continue;
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  const { data: actor } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (!canAccessAdmin(actor?.role, user.email)) {
    return NextResponse.json({ error: "権限がありません" }, { status: 403 });
  }

  let body: {
    text?: string;
    mode?: SendMode;
    lineUserId?: string;
    lineUserIds?: string[];
    audience?: AudienceFilter;
    link?: LinkFilter;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  const text = body.text?.trim() || "";
  const mode = body.mode;
  if (!text) {
    return NextResponse.json({ error: "本文を入力してください" }, { status: 400 });
  }
  if (text.length > TEXT_MAX) {
    return NextResponse.json({ error: `本文は${TEXT_MAX}文字までです` }, { status: 400 });
  }
  if (mode !== "one" && mode !== "filter" && mode !== "all") {
    return NextResponse.json({ error: "送信方法が不正です" }, { status: 400 });
  }

  const admin = createAdminClient();
  let query = admin
    .from("line_followers")
    .select("line_user_id, display_name")
    .eq("status", "followed");

  if (mode === "one") {
    const ids = collectLineUserIds(body);
    if (ids.length === 0) {
      return NextResponse.json({ error: "送信先を選んでください" }, { status: 400 });
    }
    if (ids.length > 500) {
      return NextResponse.json({ error: "一度に送れるのは500人までです" }, { status: 400 });
    }
    query = query.in("line_user_id", ids);
  } else if (mode === "filter") {
    if (body.audience === "viewer" || body.audience === "instructor") {
      query = query.eq("audience", body.audience);
    }
    if (body.link === "linked") query = query.not("profile_id", "is", null);
    if (body.link === "unlinked") query = query.is("profile_id", null);
  }

  const { data, error } = await query.limit(501);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const recipients = data || [];
  if (recipients.length === 0) {
    return NextResponse.json({ error: "送る相手がいません。ブロック中の人は対象外です。" }, { status: 400 });
  }
  if (recipients.length > 500) {
    return NextResponse.json(
      { error: "対象が500人を超えています。絞り込みを使ってください。" },
      { status: 400 }
    );
  }

  let sent = 0;
  const failed: string[] = [];
  for (const row of recipients) {
    const id = row.line_user_id as string;
    const name = (row.display_name as string | null)?.trim() || "名前なし";
    const result = await pushLineTextToFriend(id, text);
    if (result.ok) sent += 1;
    else failed.push(name);
  }

  return NextResponse.json(
    {
      ok: failed.length === 0,
      sent,
      failed: failed.length,
      failedNames: failed.slice(0, 8),
      error:
        sent === 0 ? "1人も送れませんでした。友だちでない人には届きません。" : undefined,
    },
    { status: sent === 0 ? 400 : 200 }
  );
}
