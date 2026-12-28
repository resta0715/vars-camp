"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { JAN_LAUNCH_HOURS, JAN_LAUNCH_MAX, JAN_LAUNCH_YMDS, formatJanDay, formatJanSlot } from "@/lib/jan-launch";

type Day = { ymd: string; label: string; available: boolean };
type Claimed = { ymd: string; hour: number; label: string };

function placeholderDays(): Day[] {
  return JAN_LAUNCH_YMDS.map((ymd) => ({
    ymd,
    label: formatJanDay(ymd),
    available: false,
  }));
}

export function JanPublicForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [days, setDays] = useState<Day[]>([]);
  const [filled, setFilled] = useState(0);
  const [closed, setClosed] = useState(false);
  const [ymd, setYmd] = useState("");
  const [hour, setHour] = useState<number | "">("");
  const [claimed, setClaimed] = useState<Claimed | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const res = await fetch("/api/jan-bookings", { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setOffline(true);
      setDays(placeholderDays());
      setError(data.error || "読み込みに失敗しました");
      setLoading(false);
      return;
    }
    setOffline(false);
    setError(null);
    setDays(data.days || []);
    setFilled(data.filled || 0);
    setClosed(!!data.closed);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/jan-bookings", { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) {
          setOffline(true);
          setDays(placeholderDays());
          setError(data.error || "読み込みに失敗しました");
          setLoading(false);
          return;
        }
        setOffline(false);
        setError(null);
        setDays(data.days || []);
        setFilled(data.filled || 0);
        setClosed(!!data.closed);
        setLoading(false);
      } catch {
        if (!active) return;
        setOffline(true);
        setDays(placeholderDays());
        setError("読み込みに失敗しました");
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const submit = async () => {
    if (!name.trim() || !email.trim() || !ymd || hour === "") return;
    setSaving(true);
    setError(null);
    const res = await fetch("/api/jan-bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, ymd, hour }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(data.error || "この日時は選べませんでした。別の日を選んでください。");
      if (data.closed) setClosed(true);
      await load();
      setYmd("");
      setHour("");
      return;
    }
    setClaimed(data.claimed);
  };

  if (loading) {
    return <p className="text-gray-500">読み込み中...</p>;
  }

  if (claimed) {
    return (
      <div className="rounded-2xl border border-brand-100 bg-brand-50 px-5 py-6">
        <p className="text-sm font-semibold text-brand-700">予約が確定しました</p>
        <p className="mt-2 text-2xl font-bold text-gray-900">{claimed.label}</p>
        <p className="mt-3 text-sm leading-relaxed text-gray-600">
          {name.trim()}さんの本予約が確定しました。変更がある場合は、運営までご連絡ください。
        </p>
      </div>
    );
  }

  const selectedDay = days.find((day) => day.ymd === ymd);
  const ready = name.trim().length > 0 && email.trim().length > 0 && !!ymd && hour !== "";

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-600">
        先着 {filled} / {JAN_LAUNCH_MAX} 枠
      </p>

      {closed ? (
        <p className="text-sm leading-relaxed text-gray-600">
          1月の{JAN_LAUNCH_MAX}枠は、すべて埋まりました。
        </p>
      ) : (
        <>
          <div className="space-y-4">
            <label className="block">
              <span className="text-sm font-semibold text-gray-700">
                お名前 <span className="text-red-500">*</span>
              </span>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                className="mt-2 h-11 text-base"
                placeholder="山田 花子"
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-gray-700">
                メールアドレス <span className="text-red-500">*</span>
              </span>
              <Input
                type="email"
                inputMode="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                className="mt-2 h-11 text-base"
                placeholder="you@example.com"
              />
            </label>
          </div>

          <div>
            <p className="text-sm font-semibold text-gray-700">日付</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {days.map((day) => {
                const selected = ymd === day.ymd;
                return (
                  <button
                    key={day.ymd}
                    type="button"
                    disabled={!day.available}
                    onClick={() => {
                      setYmd(day.ymd);
                      setHour("");
                      setError(null);
                    }}
                    className={`rounded-xl border px-3 py-3 text-left text-sm font-medium transition-colors ${
                      selected
                        ? "border-brand-500 bg-brand-50 text-brand-800"
                        : day.available
                          ? "border-gray-200 bg-white text-gray-800 hover:border-gray-300"
                          : "cursor-not-allowed border-gray-100 bg-gray-50 text-gray-400"
                    }`}
                  >
                    {day.label}
                    {!day.available && !offline && (
                      <span className="mt-1 block text-xs font-normal">この日は締まりました</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {selectedDay?.available && (
            <div>
              <p className="text-sm font-semibold text-gray-700">開始時刻</p>
              <p className="mt-1 text-xs text-gray-500">
                この期間は1日1枠です。どれか1つが入ると、その日は締まります。
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {JAN_LAUNCH_HOURS.map((item) => {
                  const selected = hour === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setHour(item);
                        setError(null);
                      }}
                      className={`rounded-xl border px-3 py-3 text-sm font-medium ${
                        selected
                          ? "border-brand-500 bg-brand-50 text-brand-800"
                          : "border-gray-200 bg-white text-gray-800 hover:border-gray-300"
                      }`}
                    >
                      {item}時〜
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {ymd && hour !== "" && (
            <p className="text-sm text-gray-600">
              選択中:{" "}
              <span className="font-semibold text-gray-900">{formatJanSlot(ymd, hour)}</span>
            </p>
          )}
        </>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {!closed && (
        <Button
          type="button"
          size="xl"
          className="w-full"
          disabled={!ready || saving}
          onClick={submit}
        >
          {saving ? "送信中..." : "この日時で予約する"}
        </Button>
      )}
    </div>
  );
}
