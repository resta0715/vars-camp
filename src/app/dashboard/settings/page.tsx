"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { CategoryPicker } from "@/components/seminars/category-picker";
import {
  normalizeCategorySelection,
  validateCategorySelection,
  type CategorySelection,
} from "@/lib/seminar-taxonomy";

export default function DashboardSettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isInstructor, setIsInstructor] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    salon_name: "",
    phone: "",
    salon_location: "",
  });
  const [categories, setCategories] = useState<CategorySelection>({
    majorSlugs: [],
    minorSlugs: [],
    otherText: "",
  });

  useEffect(() => {
    const load = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/auth/salon?redirect=/dashboard/settings");
        return;
      }
      let { data: profile } = await supabase
        .from("profiles")
        .select("role, full_name, salon_name, phone, salon_location, line_display_name, major_slugs, minor_slugs, category_other_text")
        .eq("id", user.id)
        .maybeSingle();
      if (!profile) {
        const fallback = await supabase
          .from("profiles")
          .select("role, full_name, salon_name, phone, salon_location, line_display_name")
          .eq("id", user.id)
          .maybeSingle();
        profile = fallback.data as typeof profile;
      }
      setIsInstructor(profile?.role === "instructor");
      setForm({
        full_name: profile?.full_name || profile?.line_display_name || "",
        salon_name: profile?.salon_name || "",
        phone: profile?.phone || "",
        salon_location: profile?.salon_location || "",
      });
      setCategories({
        majorSlugs: profile?.major_slugs || [],
        minorSlugs: profile?.minor_slugs || [],
        otherText: profile?.category_other_text || "",
      });
      setLoading(false);
    };
    void load();
  }, [router]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const normalized = normalizeCategorySelection(categories);
    const categoryError = validateCategorySelection(normalized);
    if (categoryError) {
      setError(categoryError);
      return;
    }
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/auth/salon-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          major_slugs: normalized.majorSlugs,
          minor_slugs: normalized.minorSlugs,
          category_other_text: normalized.otherText,
          require_categories: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "保存できませんでした");
        setSaving(false);
        return;
      }
      setSaved(true);
      setSaving(false);
      router.refresh();
    } catch {
      setError("通信に失敗しました");
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-gray-50 text-gray-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        読み込み中...
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col bg-gray-50">
      <main className="mx-auto w-full max-w-lg px-4 py-8 sm:px-6">
        <Link
          href={isInstructor ? "/instructor" : "/dashboard"}
          className="mb-6 inline-flex items-center text-sm text-gray-500 hover:text-gray-700"
        >
          <ArrowLeft className="mr-1 h-4 w-4" />
          {isInstructor ? "講師パネルに戻る" : "マイページに戻る"}
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>プロフィール設定</CardTitle>
            <CardDescription>氏名・サロン名・電話番号を変更できます。</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={save} className="space-y-3">
              {error && (
                <div className="rounded bg-red-100 px-3 py-2 text-sm text-red-700">{error}</div>
              )}
              {saved && (
                <div className="rounded bg-green-50 px-3 py-2 text-sm text-green-800">
                  保存しました。
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">氏名</label>
                <Input
                  value={form.full_name}
                  onChange={(e) => setForm((prev) => ({ ...prev, full_name: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">サロン名</label>
                <Input
                  value={form.salon_name}
                  onChange={(e) => setForm((prev) => ({ ...prev, salon_name: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">電話番号</label>
                <Input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">勤務地（任意）</label>
                <Input
                  value={form.salon_location}
                  onChange={(e) => setForm((prev) => ({ ...prev, salon_location: e.target.value }))}
                  placeholder="例: 埼玉県北本市"
                />
              </div>
              <div className="pt-2">
                <p className="mb-2 text-sm font-medium text-gray-800">見たい講習のカテゴリ</p>
                <p className="mb-3 text-xs text-gray-500">
                  大カテゴリを選ぶと、一覧とスケジュールはその大カテゴリの講習だけになります。小カテゴリまで選んでください。
                </p>
                <CategoryPicker value={categories} onChange={setCategories} />
              </div>
              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "保存する"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
