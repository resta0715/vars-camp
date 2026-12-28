import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeCategorySelection,
  parseCategorySelection,
  validateCategorySelection,
} from "@/lib/seminar-taxonomy";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  let body: {
    full_name?: string;
    salon_name?: string;
    phone?: string;
    salon_location?: string;
    major_slugs?: string[];
    minor_slugs?: string[];
    category_other_text?: string;
    require_categories?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  const fullName = body.full_name?.trim() || "";
  const salonName = body.salon_name?.trim() || "";
  const phone = body.phone?.trim() || "";
  const salonLocation = body.salon_location?.trim() || "";

  if (!fullName || !salonName || !phone) {
    return NextResponse.json({ error: "氏名・サロン名・電話番号は必須です" }, { status: 400 });
  }

  const requireCategories =
    body.require_categories === true ||
    body.major_slugs !== undefined ||
    body.minor_slugs !== undefined ||
    body.category_other_text !== undefined;
  const selection = normalizeCategorySelection(parseCategorySelection(body));
  if (requireCategories) {
    const categoryError = validateCategorySelection(selection);
    if (categoryError) {
      return NextResponse.json({ error: categoryError }, { status: 400 });
    }
  }

  const update: Record<string, unknown> = {
    full_name: fullName,
    salon_name: salonName,
    phone,
    salon_location: salonLocation || null,
  };
  if (requireCategories) {
    update.major_slugs = selection.majorSlugs;
    update.minor_slugs = selection.minorSlugs;
    update.category_other_text = selection.otherText || null;
  }

  const { data: updated, error } = await supabase
    .from("profiles")
    .update(update)
    .eq("id", user.id)
    .select("line_user_id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, hasLine: Boolean(updated?.line_user_id) });
}
