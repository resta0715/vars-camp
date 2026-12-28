"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function SeminarEditForm({
  seminarId,
  title,
  description,
}: {
  seminarId: string;
  title: string;
  description: string;
}) {
  const router = useRouter();
  const [form, setForm] = useState({ title, description });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch(`/api/instructor/seminars/${seminarId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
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

  return (
    <Card className="mt-8">
      <CardHeader>
        <CardTitle className="text-base">タイトルと説明を直す</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="space-y-3">
          <p className="text-sm text-gray-600">
            日時やカテゴリを変えるときは、事務局へ連絡してください。
          </p>
          {error && (
            <div className="rounded bg-red-100 px-3 py-2 text-sm text-red-700">{error}</div>
          )}
          {saved && (
            <div className="rounded bg-green-50 px-3 py-2 text-sm text-green-800">
              保存しました。
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">タイトル</label>
            <Input
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">内容・説明</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              rows={4}
              className="flex w-full rounded-md border border-gray-200 bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-500"
            />
          </div>
          <Button type="submit" disabled={saving || !form.title.trim()}>
            {saving ? "保存中..." : "保存する"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
