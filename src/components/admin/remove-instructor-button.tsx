"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserMinus } from "lucide-react";

export function RemoveInstructorButton({
  instructorId,
  instructorName,
}: {
  instructorId: string;
  instructorName: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setSaving(true);
    setError(null);
    const response = await fetch(`/api/admin/instructors/${instructorId}`, {
      method: "DELETE",
    });
    const result = await response.json().catch(() => ({}));
    setSaving(false);
    if (!response.ok) {
      setError(result.error || "取り消しに失敗しました");
      return;
    }
    router.push("/admin/instructors");
    router.refresh();
  };

  return (
    <div className="mt-4 rounded-lg border border-red-100 bg-red-50/70 px-4 py-3">
      <p className="text-sm font-medium text-red-900">講師登録を取り消す</p>
      <p className="mt-0.5 text-xs text-red-800">
        公開一覧と講師権限から外れます。アカウントと担当研修は残ります。テストや誤登録向けです。
      </p>
      {confirming ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={remove}
            disabled={saving}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserMinus className="h-4 w-4" />}
            {instructorName || "この講師"}を外す
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            disabled={saving}
            className="min-h-11 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm text-red-800 hover:bg-red-50 disabled:opacity-60"
          >
            やめる
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-800 hover:bg-red-50"
        >
          <UserMinus className="h-4 w-4" />
          講師から外す
        </button>
      )}
      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}
