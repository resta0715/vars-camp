"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { JAN_LAUNCH_HOURS, formatJanSlot } from "@/lib/jan-launch";

type Day = { ymd: string; label: string; available: boolean };
type Claimed = { ymd: string; hour: number; label: string };

export function JanSlotPicker({ token }: { token: string }) {
  const [name, setName] = useState<string | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [claimed, setClaimed] = useState<Claimed | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [closed, setClosed] = useState(false);
  const [ymd, setYmd] = useState("");
  const [hour, setHour] = useState<number | "">("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  const load = async () => {
    const res = await fetch(`/api/launch-invites/${token}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMissing(true);
      setError(data.error || "リンクが無効です");
      setLoading(false);
      return;
    }
    setName(data.instructorName || null);
    setDays(data.days || []);
    setClaimed(data.claimed || null);
    setUnavailable(!!data.unavailable);
    setClosed(!!data.closed);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/launch-invites/${token}`);
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) {
          setMissing(true);
          setError(data.error || "リンクが無効です");
          setLoading(false);
          return;
        }
        setName(data.instructorName || null);
        setDays(data.days || []);
        setClaimed(data.claimed || null);
        setUnavailable(!!data.unavailable);
        setClosed(!!data.closed);
        setLoading(false);
      } catch {
        if (!active) return;
        setMissing(true);
        setError("読み込みに失敗しました");
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const submit = async () => {
    if (!ymd || hour === "") return;
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/launch-invites/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ymd, hour }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(data.error || "この日時は選べませんでした。別の日を選んでください。");
      await load();
      setYmd("");
      setHour("");
      return;
    }
    setClaimed(data.claimed);
  };

  const submitUnavailable = async () => {
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/launch-invites/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ unavailable: true }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(data.error || "送信に失敗しました");
      return;
    }
    setUnavailable(true);
  };

  if (loading) {
    return <p className="text-gray-500">読み込み中...</p>;
  }

  if (missing) {
    return (
      <p className="text-gray-600">{error || "このリンクは使えません。運営までご連絡ください。"}</p>
    );
  }

  if (claimed) {
    return (
      <div className="rounded-2xl border border-brand-100 bg-brand-50 px-5 py-6">
        <p className="text-sm font-semibold text-brand-700">予約が確定しました</p>
        <p className="mt-2 text-2xl font-bold text-gray-900">{claimed.label}</p>
        <p className="mt-3 text-sm leading-relaxed text-gray-600">
          {name ? `${name}さん、` : ""}この日時で本予約が確定しました。変更がある場合は、運営までご連絡ください。
        </p>
      </div>
    );
  }

  if (unavailable) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-gray-50 px-5 py-6">
        <p className="text-sm font-semibold text-gray-700">受け付けました</p>
        <p className="mt-2 text-xl font-bold text-gray-900">この中に希望日程がない</p>
        <p className="mt-3 text-sm leading-relaxed text-gray-600">
          {name ? `${name}さん、` : ""}承知しました。また別の機会にご相談します。
        </p>
      </div>
    );
  }

  const selectedDay = days.find((day) => day.ymd === ymd);

  return (
    <div className="space-y-6">
      {!closed && (
      <>
      <div>
        <p className="text-sm font-semibold text-gray-700">日付</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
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
                {!day.available && (
                  <span className="mt-1 block text-xs font-normal">調整済み</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {selectedDay?.available && (
        <div>
          <p className="text-sm font-semibold text-gray-700">開始時刻</p>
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
          選択中: <span className="font-semibold text-gray-900">{formatJanSlot(ymd, hour)}</span>
        </p>
      )}
      </>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {closed ? (
        <p className="text-sm leading-relaxed text-gray-600">
          今回の1月開催は、日程の調整が終わりました。
        </p>
      ) : (
        <Button
          type="button"
          size="xl"
          className="w-full"
          disabled={!ymd || hour === "" || saving}
          onClick={submit}
        >
          {saving ? "送信中..." : "この日時で確定する"}
        </Button>
      )}

      <button
        type="button"
        disabled={saving}
        onClick={submitUnavailable}
        className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
      >
        この中に希望日程がない
      </button>
    </div>
  );
}
