"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Scissors } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { BrandName } from "@/components/layout/brand-name";
import { isLineConnectPath, lineConnectHref } from "@/lib/line-connect";

function CompleteForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/dashboard";
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    full_name: "",
    salon_name: "",
    phone: "",
    salon_location: "",
  });

  useEffect(() => {
    const load = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/auth/salon?mode=signup");
        return;
      }
      const { data } = await supabase
        .from("profiles")
        .select("full_name, salon_name, phone, salon_location, line_display_name")
        .eq("id", user.id)
        .maybeSingle();
      setForm({
        full_name: data?.full_name || data?.line_display_name || "",
        salon_name: data?.salon_name || "",
        phone: data?.phone || "",
        salon_location: data?.salon_location || "",
      });
      setLoading(false);
    };
    void load();
  }, [router]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/salon-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "保存できませんでした");
        setSaving(false);
        return;
      }
      const dest = redirect.startsWith("/") ? redirect : "/dashboard";
      const next = data.hasLine || isLineConnectPath(dest) ? dest : lineConnectHref(dest);
      router.replace(next);
      router.refresh();
    } catch {
      setError("通信に失敗しました");
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-center text-gray-400">読み込み中...</p>;
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-brand-100">
          <Scissors className="h-5 w-5 text-brand-700" />
        </div>
        <CardTitle className="text-xl">会員情報の登録</CardTitle>
        <CardDescription>
          LINEのIDと登録日は自動で保存されます。氏名・サロン・電話を入れてください。
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="space-y-3">
          {error && (
            <div className="rounded bg-red-100 px-3 py-2 text-sm text-red-700">{error}</div>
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
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "登録して進む"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function SalonCompletePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-brand-100 px-4">
      <div className="w-full max-w-md">
        <p className="mb-4 text-center text-lg font-bold text-gray-900">
          <BrandName />
        </p>
        <Suspense fallback={<p className="text-center text-gray-400">読み込み中...</p>}>
          <CompleteForm />
        </Suspense>
      </div>
    </div>
  );
}
