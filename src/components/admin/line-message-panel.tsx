"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export type LineSendTarget = {
  line_user_id: string;
  display_name: string | null;
  status: "followed" | "unfollowed";
  audience: "viewer" | "instructor";
  linked: boolean;
};

type Mode = "one" | "filter" | "all";
type AudienceFilter = "all" | "viewer" | "instructor";
type LinkFilter = "any" | "linked" | "unlinked";

export function LineMessagePanel({
  followers,
  selected,
  pick,
  pageAudience,
  onToggle,
  onRemove,
  onClear,
}: {
  followers: LineSendTarget[];
  selected: LineSendTarget[];
  pick: number;
  pageAudience: "viewer" | "instructor";
  onToggle: (row: LineSendTarget) => void;
  onRemove: (lineUserId: string) => void;
  onClear: () => void;
}) {
  const [mode, setMode] = useState<Mode>("one");
  const [audience, setAudience] = useState<AudienceFilter>("all");
  const [link, setLink] = useState<LinkFilter>("any");
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (pick > 0) setMode("one");
  }, [pick]);

  const recipients = useMemo(() => {
    const friends = followers.filter((row) => row.status === "followed");
    if (mode === "one") {
      return selected.filter((row) => row.status === "followed");
    }
    if (mode === "all") return friends;
    return friends.filter((row) => {
      if (audience !== "all" && row.audience !== audience) return false;
      if (link === "linked" && !row.linked) return false;
      if (link === "unlinked" && row.linked) return false;
      return true;
    });
  }, [followers, mode, selected, audience, link]);

  const selectedIds = useMemo(() => new Set(selected.map((row) => row.line_user_id)), [selected]);
  const blockedCount = selected.filter((row) => row.status !== "followed").length;
  const nameQuery = query.trim().toLowerCase();
  const nameMatches = useMemo(() => {
    if (!nameQuery) return [];
    return followers.filter((row) => {
      const name = (row.display_name || "").toLowerCase();
      return name.includes(nameQuery) || row.line_user_id.toLowerCase().includes(nameQuery);
    });
  }, [followers, nameQuery]);
  const nameHits = nameMatches.slice(0, 8);
  const nameRest = nameMatches.length - nameHits.length;

  const send = async () => {
    const body = text.trim();
    if (!body) {
      setNotice("本文を入力してください");
      return;
    }
    if (recipients.length === 0) {
      setNotice(mode === "one" ? "送る人を選んでください" : "送る相手がいません");
      return;
    }
    const preview = recipients
      .slice(0, 8)
      .map((row) => row.display_name || "名前なし")
      .join("、");
    const more = recipients.length > 8 ? ` ほか${recipients.length - 8}人` : "";
    const ok = window.confirm(
      `${recipients.length}人に公式LINEで送ります。\n${preview}${more}\n\n送ったあとは取り消せません。`
    );
    if (!ok) return;

    setSending(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/line/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: body,
          mode,
          lineUserIds: mode === "one" ? recipients.map((row) => row.line_user_id) : undefined,
          audience,
          link,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        sent?: number;
        failed?: number;
        failedNames?: string[];
      };
      if (!res.ok && !data.sent) {
        setNotice(data.error || "送信に失敗しました");
        return;
      }
      const failedNote =
        data.failed && data.failed > 0
          ? ` ${data.failed}人は届きませんでした${
              data.failedNames?.length ? `（${data.failedNames.join("、")}）` : ""
            }`
          : "";
      setNotice(`${data.sent || 0}人に送りました。${failedNote}`.trim());
      if ((data.failed || 0) === 0) setText("");
    } catch {
      setNotice("送信に失敗しました");
    } finally {
      setSending(false);
    }
  };

  return (
    <Card id="line-send" className="mb-6">
      <CardContent className="space-y-4 p-4">
        <div>
          <p className="font-medium text-gray-900">公式LINEに送る</p>
          <p className="mt-1 text-sm text-gray-500">
            個別は複数人を選べます。条件を指定した送信と、友だち全員への一斉送信もあります。ブロック中の人には届きません。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["one", "個別送信"],
              ["filter", "絞り込み送信"],
              ["all", "一斉送信"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                mode === value
                  ? "bg-brand-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {mode === "one" && (
          <div className="space-y-3">
            {selected.length === 0 ? (
              <p className="text-sm text-gray-700">
                下の一覧でチェックを入れるか、名前を入れて追加します。
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {selected.map((row) => {
                  const name = row.display_name || "名前なし";
                  const otherMenu =
                    row.audience !== pageAudience
                      ? row.audience === "instructor"
                        ? "講師"
                        : "視聴者"
                      : "";
                  return (
                    <button
                      key={row.line_user_id}
                      type="button"
                      onClick={() => onRemove(row.line_user_id)}
                      className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-800 hover:bg-brand-100"
                      aria-label={`${name}を送信先から外す`}
                    >
                      {name}
                      {otherMenu ? `（${otherMenu}）` : ""}
                      {row.status === "unfollowed" ? "（ブロック中）" : ""}
                      <span aria-hidden="true">×</span>
                    </button>
                  );
                })}
                <button type="button" onClick={onClear} className="text-sm text-gray-500 underline">
                  選択を外す
                </button>
              </div>
            )}
            {blockedCount > 0 && (
              <p className="text-sm text-gray-500">
                ブロック中の{blockedCount}人は対象から外れています。
              </p>
            )}
            <label className="block max-w-sm text-sm text-gray-700">
              名前で追加
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setQuery("");
                }}
                placeholder="名前の一部"
                className="mt-1 h-9 w-full rounded-md border border-gray-200 px-3 text-sm"
              />
            </label>
            {nameQuery && (
              <div className="max-w-sm overflow-hidden rounded-md border border-gray-200 bg-white">
                {nameHits.length === 0 ? (
                  <p className="px-3 py-2 text-sm text-gray-500">該当する友だちがいません</p>
                ) : (
                  nameHits.map((row) => {
                    const picked = selectedIds.has(row.line_user_id);
                    const blocked = row.status !== "followed";
                    return (
                      <button
                        key={row.line_user_id}
                        type="button"
                        disabled={blocked && !picked}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onToggle(row)}
                        className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-gray-50 disabled:text-gray-400"
                      >
                        <span>
                          {row.display_name || "名前なし"}（
                          {row.audience === "instructor" ? "講師" : "視聴者"}）
                        </span>
                        <span className="shrink-0 text-xs text-gray-500">
                          {blocked ? "ブロック中" : picked ? "選択中" : "追加"}
                        </span>
                      </button>
                    );
                  })
                )}
                {nameRest > 0 && (
                  <p className="border-t border-gray-100 px-3 py-2 text-xs text-gray-500">
                    ほか{nameRest}人は、名前をもう少し入れて絞ってください。
                  </p>
                )}
              </div>
            )}
          </div>
        )}
        {mode === "filter" && (
          <div className="flex flex-wrap gap-3 text-sm">
            <label className="flex items-center gap-2">
              メニュー
              <select
                className="h-9 rounded-md border border-gray-200 bg-white px-2"
                value={audience}
                onChange={(e) => setAudience(e.target.value as AudienceFilter)}
              >
                <option value="all">視聴者と講師</option>
                <option value="viewer">視聴者メニュー</option>
                <option value="instructor">講師メニュー</option>
              </select>
            </label>
            <label className="flex items-center gap-2">
              アカウント
              <select
                className="h-9 rounded-md border border-gray-200 bg-white px-2"
                value={link}
                onChange={(e) => setLink(e.target.value as LinkFilter)}
              >
                <option value="any">問わない</option>
                <option value="linked">サイトと紐づき済み</option>
                <option value="unlinked">未紐づけ</option>
              </select>
            </label>
          </div>
        )}
        {mode === "all" && (
          <p className="text-sm text-gray-700">いま友だちな人全員が対象です。</p>
        )}
        <p className="text-sm font-medium text-gray-900">対象 {recipients.length}人</p>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={5000}
          rows={5}
          placeholder="送る文章"
          className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm"
        />
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-gray-400">{text.trim().length} / 5000</p>
          <Button type="button" onClick={send} disabled={sending || recipients.length === 0}>
            {sending ? "送信中..." : `${recipients.length}人に送る`}
          </Button>
        </div>
        {notice && <p className="text-sm text-gray-700">{notice}</p>}
      </CardContent>
    </Card>
  );
}
