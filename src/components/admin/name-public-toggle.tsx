"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

export function NamePublicToggle({
  instructorId,
  initial,
}: {
  instructorId: string;
  initial: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = async () => {
    const next = !value;
    setSaving(true);
    setError(null);
    const response = await fetch("/api/instructor/name-public", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ instructor_id: instructorId, name_public: next }),
    });
    const result = await response.json().catch(() => ({}));
    setSaving(false);
    if (!response.ok) {
      setError(result.error || "更新に失敗しました");
      return;
    }
    setValue(next);
    router.refresh();
  };

  return (
    <div className="mt-4 rounded-lg border border-gray-100 bg-gray-50 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-gray-900">一覧で名前を出す</p>
          <p className="mt-0.5 text-xs text-gray-500">
            オフにすると、公開の講師一覧とプロフィールから氏名だけ消えます。写真と本文はそのままです。
          </p>
        </div>
        <button
          type="button"
          onClick={toggle}
          disabled={saving}
          className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-60 ${
            value
              ? "border-green-300 bg-green-50 text-green-700"
              : "border-gray-300 bg-white text-gray-500"
          }`}
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : value ? (
            <Eye className="h-4 w-4" />
          ) : (
            <EyeOff className="h-4 w-4" />
          )}
          {value ? "名前を表示" : "名前を隠す"}
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
