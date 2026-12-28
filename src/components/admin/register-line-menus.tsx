"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function RegisterLineMenus() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/line/rich-menus", { method: "POST" });
      const data = (await res.json()) as { error?: string; viewer?: string; instructor?: string };
      if (!res.ok) {
        setMessage(data.error || "登録に失敗しました");
        return;
      }
      setMessage("視聴者メニューと講師メニューをLINEに登録し、初期表示を視聴者にしました。");
    } catch {
      setMessage("登録に失敗しました");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-6 rounded-xl border border-gray-200 bg-white p-4">
      <p className="text-sm font-medium text-gray-900">リッチメニュー（一本化）</p>
      <p className="mt-1 text-sm text-gray-500">
        視聴者用と講師用の画像をLINEに載せ、友だち追加時は視聴者メニュー、講師承認後に講師メニューへ切り替えます。
      </p>
      <Button className="mt-3" onClick={run} disabled={busy}>
        {busy ? "登録中…" : "2種のメニューをLINEに登録"}
      </Button>
      {message && <p className="mt-2 text-sm text-gray-600">{message}</p>}
    </div>
  );
}
