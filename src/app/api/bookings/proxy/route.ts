import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { sameSalon } from "@/lib/salon-match";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  let body: { seminarId?: string; email?: string; clear?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  const seminarId = body.seminarId?.trim();
  if (!seminarId) {
    return NextResponse.json({ error: "講習が指定されていません" }, { status: 400 });
  }

  const admin = createAdminClient();
  const [{ data: booking }, { data: seminar }, { data: owner }] = await Promise.all([
    admin
      .from("bookings")
      .select("id, user_id, status, proxy_user_id")
      .eq("seminar_id", seminarId)
      .eq("user_id", user.id)
      .eq("status", "confirmed")
      .maybeSingle(),
    admin
      .from("seminars")
      .select("id, seminar_type, scheduled_at")
      .eq("id", seminarId)
      .maybeSingle(),
    admin.from("profiles").select("id, salon_name").eq("id", user.id).maybeSingle(),
  ]);

  if (!booking) {
    return NextResponse.json({ error: "この講習の申込みがありません" }, { status: 403 });
  }
  if (!seminar || seminar.seminar_type === "ondemand") {
    return NextResponse.json({ error: "この講習は代理出席の対象外です" }, { status: 400 });
  }
  if (seminar.scheduled_at && new Date(seminar.scheduled_at).getTime() <= Date.now()) {
    return NextResponse.json({ error: "開始時刻を過ぎたので、代理は変更できません" }, { status: 400 });
  }

  if (body.clear) {
    const { error } = await admin
      .from("bookings")
      .update({ proxy_user_id: null })
      .eq("id", booking.id);
    if (error) {
      return NextResponse.json({ error: "代理の取消に失敗しました" }, { status: 500 });
    }
    return NextResponse.json({ ok: true, proxyName: null });
  }

  const email = body.email?.trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "代理の会員のメールアドレスを入れてください" }, { status: 400 });
  }

  if (email.includes("%")) {
    return NextResponse.json({ error: "代理の会員のメールアドレスを入れてください" }, { status: 400 });
  }

  const { data: candidates } = await admin
    .from("profiles")
    .select("id, full_name, email, salon_name")
    .ilike("email", email)
    .limit(20);
  const proxy = (candidates || []).find(
    (row) => (row.email || "").toLowerCase() === email
  );

  if (!proxy) {
    return NextResponse.json(
      { error: "そのメールアドレスの会員が見つかりません" },
      { status: 404 }
    );
  }
  if (proxy.id === user.id) {
    return NextResponse.json({ error: "自分を代理にはできません" }, { status: 400 });
  }
  if (!sameSalon(owner?.salon_name, proxy.salon_name)) {
    return NextResponse.json(
      { error: "代理にできるのは、同じサロン名で登録している会員だけです" },
      { status: 400 }
    );
  }

  const { data: ownSeat } = await admin
    .from("bookings")
    .select("id")
    .eq("seminar_id", seminarId)
    .eq("user_id", proxy.id)
    .eq("status", "confirmed")
    .maybeSingle();
  if (ownSeat) {
    return NextResponse.json(
      { error: "この人は自分で申し込んでいます" },
      { status: 400 }
    );
  }

  const { data: alreadyProxy } = await admin
    .from("bookings")
    .select("id")
    .eq("seminar_id", seminarId)
    .eq("proxy_user_id", proxy.id)
    .eq("status", "confirmed")
    .neq("id", booking.id)
    .maybeSingle();
  if (alreadyProxy) {
    return NextResponse.json(
      { error: "この人は、別の申込みの代理になっています" },
      { status: 400 }
    );
  }

  const { error } = await admin
    .from("bookings")
    .update({ proxy_user_id: proxy.id })
    .eq("id", booking.id);
  if (error) {
    return NextResponse.json({ error: "代理の指定に失敗しました" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    proxyName: proxy.full_name || "会員",
  });
}
