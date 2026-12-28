"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

type Person = { name: string; linked: boolean };

export function StaffLineMenuPanel({
  enabled,
  people,
}: {
  enabled: boolean;
  people: Person[];
}) {
  const [on, setOn] = useState(enabled);
  const [busy, setBusy] = useState<"viewer" | "restore" | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const run = async (mode: "viewer" | "restore") => {
    setBusy(mode);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/line/staff-menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const data = (await res.json()) as {
        error?: string;
        enabled?: boolean;
        switched?: { name: string; ok: boolean }[];
        skipped?: { name: string; reason: string }[];
      };
      if (!res.ok) {
        setMessage(data.error || "切り替えに失敗しました");
        return;
      }
      setOn(Boolean(data.enabled));
      const done = (data.switched || [])
        .map((row) => `${row.name}${row.ok ? "" : "（LINEへの反映に失敗）"}`)
        .join("、");
      const skipped = (data.skipped || [])
        .map((row) => `${row.name}（${row.reason}）`)
        .join("、");
      const lead =
        mode === "viewer"
          ? "美容師メニューに切り替えました。"
          : "講師メニューに戻しました。";
      setMessage([lead, done && `反映: ${done}`, skipped && `対象外: ${skipped}`].filter(Boolean).join(" "));
    } catch {
      setMessage("切り替えに失敗しました");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mb-6 rounded-xl border border-gray-200 bg-white p-4">
      <p className="text-sm font-medium text-gray-900">VARS運営のLINEメニュー</p>
      <p className="mt-1 text-sm text-gray-500">
        サイトの権限はそのままです。公式LINEのリッチメニューだけ、美容師と同じ画面にする一時切り替えです。
      </p>
      <p className="mt-2 text-sm text-gray-700">
        いまの表示: {on ? "美容師メニュー" : "講師メニュー"}
      </p>
      {people.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm text-gray-600">
          {people.map((person, index) => (
            <li key={`${person.name}-${index}`}>
              {person.name}
              {person.linked ? "" : "（公式LINE未連携）"}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={() => run("viewer")} disabled={busy !== null}>
          {busy === "viewer" ? "切り替え中…" : "美容師メニューにする"}
        </Button>
        <Button variant="outline" onClick={() => run("restore")} disabled={busy !== null}>
          {busy === "restore" ? "戻しています…" : "講師メニューに戻す"}
        </Button>
      </div>
      {message && (
        <p className="mt-2 text-sm text-gray-600" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
