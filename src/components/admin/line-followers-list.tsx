"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, MessageCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export type LineFollowerListItem = {
  line_user_id: string;
  display_name: string | null;
  picture_url: string | null;
  status: "followed" | "unfollowed";
  followed_at: string;
  member_name: string | null;
  salon_name: string | null;
  profile_id?: string | null;
};

export type InstructorBindOption = {
  id: string;
  full_name: string | null;
  line_connected: boolean;
};

export function LineFollowersList({
  followers,
  title = "公式LINE",
  description = "公式LINEを友だち追加した人の固有IDです。サイト会員とまだ紐づいていない人もここに残ります。",
  linkedLabel = "会員",
  instructors = [],
  allowBind = false,
  selectedIds = [],
  onToggle,
  onToggleVisible,
  onClear,
}: {
  followers: LineFollowerListItem[];
  title?: string;
  description?: string;
  linkedLabel?: string;
  instructors?: InstructorBindOption[];
  allowBind?: boolean;
  selectedIds?: string[];
  onToggle?: (row: LineFollowerListItem) => void;
  onToggleVisible?: (rows: LineFollowerListItem[], on: boolean) => void;
  onClear?: () => void;
}) {
  const [search, setSearch] = useState("");
  const [bindingId, setBindingId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const router = useRouter();

  const unconnectedInstructors = instructors.filter((row) => !row.line_connected);

  const bind = async (lineUserId: string) => {
    const profileId = selected[lineUserId];
    if (!profileId) {
      setMessage("講師を選んでください");
      return;
    }
    setBindingId(lineUserId);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/line/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lineUserId, profileId }),
      });
      const data = (await res.json()) as { error?: string; instructorName?: string };
      if (!res.ok) {
        setMessage(data.error || "結びつけに失敗しました");
        return;
      }
      setMessage(`${data.instructorName || "講師"} と結びました`);
      router.refresh();
    } catch {
      setMessage("結びつけに失敗しました");
    } finally {
      setBindingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return followers;
    return followers.filter(
      (row) =>
        row.line_user_id.toLowerCase().includes(q) ||
        row.display_name?.toLowerCase().includes(q) ||
        row.member_name?.toLowerCase().includes(q) ||
        row.salon_name?.toLowerCase().includes(q)
    );
  }, [followers, search]);

  const followedCount = followers.filter((row) => row.status === "followed").length;
  const unlinkedCount = followers.filter((row) => !row.profile_id).length;
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const visibleFriends = filtered.filter((row) => row.status === "followed");
  const selectedVisibleCount = visibleFriends.filter((row) => selectedSet.has(row.line_user_id)).length;
  const allVisibleSelected =
    visibleFriends.length > 0 && selectedVisibleCount === visibleFriends.length;
  const headerCheckRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!headerCheckRef.current) return;
    headerCheckRef.current.indeterminate =
      selectedVisibleCount > 0 && selectedVisibleCount < visibleFriends.length;
  }, [selectedVisibleCount, visibleFriends.length]);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{followedCount}人 友だち</Badge>
          <Badge variant="secondary">未紐づけ {unlinkedCount}人</Badge>
          {selectedIds.length > 0 && (
            <Badge variant="secondary">送信先 {selectedIds.length}人</Badge>
          )}
          {selectedIds.length > 0 && onClear && (
            <button type="button" onClick={onClear} className="text-sm text-gray-500 underline">
              選択を外す
            </button>
          )}
        </div>
      </div>
      <p className="mb-6 text-sm text-gray-500">{description}</p>

      {allowBind && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-medium">この友だち＝この講師（手で結ぶ予備）</p>
          <p className="mt-1">
            講師本人の「LINEをつなぐ」が使えないときの予備です。公式LINEの友だちと講師プロフィールを選びます。名前の自動照合はしません。
          </p>
          <p className="mt-1 text-amber-800">
            LINE未接続の講師: {unconnectedInstructors.length}名
            {unconnectedInstructors.length > 0
              ? `（${unconnectedInstructors
                  .slice(0, 8)
                  .map((row) => row.full_name || "名前未設定")
                  .join("、")}${unconnectedInstructors.length > 8 ? " ほか" : ""}）`
              : ""}
          </p>
        </div>
      )}

      {message && <p className="mb-4 text-sm text-gray-700">{message}</p>}

      <div className="mb-6 relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <Input
          placeholder="表示名・固有ID・会員名・サロン名で検索"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="p-12 text-center text-gray-400">
              <MessageCircle className="mx-auto mb-3 h-10 w-10 text-gray-300" />
              {followers.length === 0
                ? "まだ友だち追加の記録がありません"
                : "該当する人がいません"}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="px-4 py-3 text-left font-medium text-gray-500">LINE名</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">固有ID</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">追加日</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">状態</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">{linkedLabel}</th>
                    {allowBind && (
                      <th className="px-4 py-3 text-left font-medium text-gray-500">講師と結ぶ</th>
                    )}
                    {onToggle && (
                      <th className="px-4 py-3 text-left font-medium text-gray-500">
                        <label className="inline-flex items-center gap-2">
                          <input
                            ref={headerCheckRef}
                            type="checkbox"
                            className="h-4 w-4 accent-brand-600"
                            checked={allVisibleSelected}
                            disabled={!onToggleVisible || visibleFriends.length === 0}
                            onChange={(e) => onToggleVisible?.(visibleFriends, e.target.checked)}
                            aria-label="表示中の友だちを選択"
                          />
                          送信
                        </label>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => (
                    <tr
                      key={row.line_user_id}
                      className={`border-b border-gray-50 ${
                        selectedSet.has(row.line_user_id) ? "bg-brand-50" : "hover:bg-gray-50"
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {row.picture_url ? (
                            <img
                              src={row.picture_url}
                              alt=""
                              className="h-8 w-8 rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
                              {row.display_name?.charAt(0) || "L"}
                            </div>
                          )}
                          <span className="font-medium text-gray-900">
                            {row.display_name || "（名前なし）"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-gray-600">
                        {row.line_user_id}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                        {new Date(row.followed_at).toLocaleDateString("ja-JP")}
                      </td>
                      <td className="px-4 py-3">
                        {row.status === "followed" ? (
                          <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
                            友だち
                          </span>
                        ) : (
                          <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
                            ブロック
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-500">
                        {row.member_name ? (
                          <span>
                            {row.member_name}
                            {row.salon_name ? ` / ${row.salon_name}` : ""}
                          </span>
                        ) : (
                          "未登録"
                        )}
                      </td>
                      {allowBind && (
                        <td className="px-4 py-3">
                          <div className="flex min-w-[220px] items-center gap-2">
                            <select
                              className="h-8 flex-1 rounded-md border border-gray-200 bg-white px-2 text-xs"
                              value={selected[row.line_user_id] || row.profile_id || ""}
                              onChange={(e) =>
                                setSelected((prev) => ({
                                  ...prev,
                                  [row.line_user_id]: e.target.value,
                                }))
                              }
                            >
                              <option value="">講師を選ぶ</option>
                              {instructors.map((inst) => (
                                <option key={inst.id} value={inst.id}>
                                  {inst.full_name || "名前未設定"}
                                  {inst.line_connected ? "（接続済）" : ""}
                                </option>
                              ))}
                            </select>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={bindingId === row.line_user_id}
                              onClick={() => bind(row.line_user_id)}
                            >
                              {bindingId === row.line_user_id ? "処理中" : "結ぶ"}
                            </Button>
                          </div>
                        </td>
                      )}
                      {onToggle && (
                        <td className="px-4 py-3">
                          <label className="inline-flex items-center gap-2 whitespace-nowrap text-sm text-gray-700">
                            <input
                              type="checkbox"
                              className="h-4 w-4 accent-brand-600"
                              checked={selectedSet.has(row.line_user_id)}
                              disabled={row.status !== "followed" && !selectedSet.has(row.line_user_id)}
                              onChange={() => onToggle(row)}
                            />
                            {row.status !== "followed"
                              ? "ブロック中"
                              : selectedSet.has(row.line_user_id)
                                ? "選択中"
                                : "送る"}
                          </label>
                        </td>
                      )}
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
