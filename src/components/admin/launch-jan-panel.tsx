"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatJanSlot, JAN_LAUNCH_MAX } from "@/lib/jan-launch";

type Instructor = {
  id: string;
  full_name: string | null;
  email: string | null;
  salon_name: string | null;
};

type Invite = {
  id: string;
  instructor_id: string;
  full_name: string | null;
  email: string | null;
  salon_name: string | null;
  url: string;
  message: string;
  claimed_ymd: string | null;
  claimed_hour: number | null;
  claimed_at: string | null;
  unavailable_at: string | null;
};

type Day = { ymd: string; label: string; available: boolean };
type PublicBooking = {
  id: string;
  name: string;
  email: string;
  label: string;
};
type Confirmed = {
  id: string;
  name: string;
  email: string;
  title: string;
  label: string;
  published: boolean;
};

export function LaunchJanPanel() {
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [days, setDays] = useState<Day[]>([]);
  const [publicBookings, setPublicBookings] = useState<PublicBooking[]>([]);
  const [confirmed, setConfirmed] = useState<Confirmed[]>([]);
  const [publicUrl, setPublicUrl] = useState("");
  const [claimedCount, setClaimedCount] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const invitedIds = useMemo(
    () => new Set(invites.map((row) => row.instructor_id)),
    [invites]
  );

  const load = async () => {
    const res = await fetch("/api/admin/launch-invites");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "読み込みに失敗しました");
      setLoading(false);
      return;
    }
    setInstructors(data.instructors || []);
    setInvites(data.invites || []);
    setDays(data.days || []);
    setPublicBookings(data.publicBookings || []);
    setConfirmed(data.confirmed || []);
    setPublicUrl(data.publicUrl || "");
    setClaimedCount(data.claimedCount || 0);
    setLoading(false);
  };

  useEffect(() => {
    load().catch(() => {
      setError("読み込みに失敗しました");
      setLoading(false);
    });
  }, []);

  const copy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1500);
  };

  const createInvites = async () => {
    if (selected.length === 0) return;
    setSaving(true);
    setError(null);
    const res = await fetch("/api/admin/launch-invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ instructor_ids: selected }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(data.error || "発行に失敗しました");
      return;
    }
    setSelected([]);
    await load();
  };

  const release = async (inviteId: string) => {
    if (!confirm("この日程を取り消しますか？枠は空きます。")) return;
    setSaving(true);
    const res = await fetch("/api/admin/launch-invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "release", invite_id: inviteId }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(data.error || "取消に失敗しました");
      return;
    }
    await load();
  };

  const releaseSeminar = async (seminarId: string) => {
    if (!confirm("この本予約を取り消しますか？その日は再び空きます。")) return;
    setSaving(true);
    const res = await fetch("/api/admin/launch-invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "release_seminar", seminar_id: seminarId }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(data.error || "取消に失敗しました");
      return;
    }
    await load();
  };

  const releasePublic = async (bookingId: string) => {
    if (!confirm("この仮押さえを取り消しますか？その日は再び空きます。")) return;
    setSaving(true);
    const res = await fetch("/api/admin/launch-invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "release_public", booking_id: bookingId }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(data.error || "取消に失敗しました");
      return;
    }
    await load();
  };

  if (loading) {
    return <p className="text-gray-400">読み込み中...</p>;
  }

  return (
    <div className="space-y-8">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">1月の日程調整</h1>
          <Badge variant="secondary">
            確定 {claimedCount} / {JAN_LAUNCH_MAX}
          </Badge>
        </div>
        <p className="text-sm text-gray-500">
          ログイン不要の受付は {publicUrl || "/reserve/jan"} です。名前とメールだけで先着1日1枠、送信した時点で本予約になります。埋まった日は、講師の予約画面でも選べません。
        </p>
        {publicUrl && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-3"
            onClick={() => copy("public-url", publicUrl)}
          >
            {copied === "public-url" ? "コピー済" : "受付URLをコピー"}
          </Button>
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <Card>
        <CardContent className="pt-5">
          <p className="mb-3 text-sm font-semibold text-gray-700">候補日</p>
          <div className="flex flex-wrap gap-2">
            {days.map((day) => (
              <span
                key={day.ymd}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  day.available ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"
                }`}
              >
                {day.label}
                {day.available ? "" : " 済"}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-gray-700">講師を選んでリンク発行</p>
            <Button type="button" disabled={selected.length === 0 || saving} onClick={createInvites}>
              {saving ? "発行中..." : `選択した${selected.length}名に発行`}
            </Button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {instructors.map((instructor) => {
              const already = invitedIds.has(instructor.id);
              const checked = selected.includes(instructor.id);
              return (
                <label
                  key={instructor.id}
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
                    already ? "border-gray-100 bg-gray-50 text-gray-400" : "border-gray-200 bg-white"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="mt-1"
                    disabled={already}
                    checked={already || checked}
                    onChange={() => {
                      setSelected((prev) =>
                        prev.includes(instructor.id)
                          ? prev.filter((id) => id !== instructor.id)
                          : [...prev, instructor.id]
                      );
                    }}
                  />
                  <span>
                    <span className="font-medium text-gray-900">
                      {instructor.full_name || "（無名）"}
                    </span>
                    {already && <span className="ml-2 text-xs text-brand-600">発行済</span>}
                    <span className="block text-xs text-gray-500">
                      {instructor.salon_name || instructor.email || ""}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="border-b border-gray-100 px-5 py-4">
            <p className="text-sm font-semibold text-gray-700">本予約</p>
            <p className="mt-1 text-xs text-gray-500">
              承認済みのライブ講習です。視聴者への公開は、タイトルと内容が決まってから研修管理で行います。
            </p>
          </div>
          {confirmed.length === 0 ? (
            <p className="p-8 text-center text-gray-400">まだありません</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="px-4 py-3 text-left font-medium text-gray-500">講師</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">メール</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">日程</th>
                  </tr>
                </thead>
                <tbody>
                  {confirmed.map((row) => (
                    <tr key={row.id} className="border-b border-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">{row.name}</td>
                      <td className="px-4 py-3 text-gray-600">{row.email}</td>
                      <td className="px-4 py-3 text-gray-700">
                        {row.label}
                        {!row.published && (
                          <button
                            type="button"
                            className="ml-2 text-xs text-gray-400 underline"
                            onClick={() => releaseSeminar(row.id)}
                          >
                            取消
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {publicBookings.length > 0 && (
      <Card>
        <CardContent className="p-0">
          <div className="border-b border-gray-100 px-5 py-4">
            <p className="text-sm font-semibold text-gray-700">残っている仮押さえ</p>
            <p className="mt-1 text-xs text-gray-500">
              ここに残っている枠は、まだ研修になっていません。
            </p>
          </div>
          {publicBookings.length === 0 ? (
            <p className="p-8 text-center text-gray-400">まだありません</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="px-4 py-3 text-left font-medium text-gray-500">名前</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">メール</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">日程</th>
                  </tr>
                </thead>
                <tbody>
                  {publicBookings.map((booking) => (
                    <tr key={booking.id} className="border-b border-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">{booking.name}</td>
                      <td className="px-4 py-3 text-gray-600">{booking.email}</td>
                      <td className="px-4 py-3 text-gray-700">
                        {booking.label}
                        <button
                          type="button"
                          className="ml-2 text-xs text-gray-400 underline"
                          onClick={() => releasePublic(booking.id)}
                        >
                          取消
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {invites.length === 0 ? (
            <p className="p-8 text-center text-gray-400">まだリンクを発行していません</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="px-4 py-3 text-left font-medium text-gray-500">講師</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">日程</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">送る</th>
                  </tr>
                </thead>
                <tbody>
                  {invites.map((invite) => (
                    <tr key={invite.id} className="border-b border-gray-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{invite.full_name || "（無名）"}</p>
                        <p className="text-xs text-gray-500">{invite.email}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-700">
                        {invite.claimed_ymd && invite.claimed_hour
                          ? formatJanSlot(invite.claimed_ymd, invite.claimed_hour)
                          : invite.unavailable_at
                            ? "希望日程なし"
                            : "未回答"}
                        {(invite.claimed_ymd || invite.unavailable_at) && (
                          <button
                            type="button"
                            className="ml-2 text-xs text-gray-400 underline"
                            onClick={() => release(invite.id)}
                          >
                            取消
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => copy(`${invite.id}-msg`, invite.message)}
                          >
                            {copied === `${invite.id}-msg` ? "コピー済" : "LINE文"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => copy(`${invite.id}-url`, invite.url)}
                          >
                            {copied === `${invite.id}-url` ? "コピー済" : "URL"}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
