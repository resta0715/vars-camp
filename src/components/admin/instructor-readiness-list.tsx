"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import {
  BindButton,
  LineFriendSelect,
  ProfileSelect,
  useAdminLineBind,
} from "@/components/admin/line-bind-controls";
import { InstructorAvatar } from "@/components/instructors/instructor-avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ReadinessRow, UnlinkedInstructorLine } from "@/lib/instructor-readiness";
import { overwriteConfirm, type LineBindChoice, type ProfileBindChoice } from "@/lib/line-bind";

type Filter = "action" | "all" | "ok";

const filters: { id: Filter; label: string }[] = [
  { id: "action", label: "要対応" },
  { id: "all", label: "すべて" },
  { id: "ok", label: "問題なし" },
];

function pill(ok: boolean, label: string) {
  return (
    <span
      className={
        ok
          ? "inline-flex rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700"
          : "inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800"
      }
    >
      {label}
    </span>
  );
}

function friendLabel(row: ReadinessRow): { ok: boolean; label: string } {
  if (row.lineFriend === "followed") return { ok: true, label: "友だち" };
  if (row.lineFriend === "unfollowed") return { ok: false, label: "ブロック" };
  return { ok: false, label: "未登録" };
}

function linkLabel(row: ReadinessRow): { ok: boolean; label: string } {
  if (row.lineLinked === "linked") return { ok: true, label: "結びついている" };
  if (row.lineLinked === "partial") return { ok: false, label: "片側だけ" };
  return { ok: false, label: "未紐づけ" };
}

function menuLabel(row: ReadinessRow): { ok: boolean; label: string } | null {
  if (!row.menu) return null;
  if (row.menu === "instructor") return { ok: true, label: "講師メニュー" };
  return { ok: false, label: "視聴者メニュー" };
}

export function InstructorReadinessList({
  rows,
  unlinked,
  lineChoices,
  instructorChoices,
}: {
  rows: ReadinessRow[];
  unlinked: UnlinkedInstructorLine[];
  lineChoices: LineBindChoice[];
  instructorChoices: ProfileBindChoice[];
}) {
  const [filter, setFilter] = useState<Filter>("action");
  const [search, setSearch] = useState("");
  const [selectedLine, setSelectedLine] = useState<Record<string, string>>({});
  const [selectedProfile, setSelectedProfile] = useState<Record<string, string>>({});
  const { bind, bindingKey, message } = useAdminLineBind();

  const counts = useMemo(() => {
    return {
      total: rows.length,
      profile: rows.filter((row) => row.profileRegistered).length,
      friend: rows.filter((row) => row.lineFriend === "followed").length,
      linked: rows.filter((row) => row.lineLinked === "linked").length,
      action: rows.filter((row) => row.needsAction).length,
    };
  }, [rows]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === "action" && !row.needsAction) return false;
      if (filter === "ok" && row.needsAction) return false;
      if (!q) return true;
      return (
        row.fullName?.toLowerCase().includes(q) ||
        row.email?.toLowerCase().includes(q) ||
        row.lineName?.toLowerCase().includes(q)
      );
    });
  }, [rows, filter, search]);

  const summary = [
    { label: "講師", value: counts.total },
    { label: "プロフィール登録済", value: counts.profile },
    { label: "公式LINE友だち", value: counts.friend },
    { label: "結びついている", value: counts.linked },
    { label: "要対応", value: counts.action },
  ];

  return (
    <div>
      <div className="mb-2">
        <h1 className="text-2xl font-bold text-gray-900">講師チェック</h1>
        <p className="mt-2 max-w-3xl text-sm text-gray-500">
          承認済みの講師について、プロフィールの入力と公式LINEの友だち・アカウントの結びつきを並べています。要対応は、名前・サロンか拠点・自己紹介のどれかが空、公式LINEの友だちでない、結びつきが片側だけ、またはメニューが視聴者のまま、のいずれかです。
        </p>
      </div>

      <div className="mb-6 mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {summary.map((item) => (
          <Card key={item.label}>
            <CardContent className="px-4 py-4">
              <p className="text-xs text-gray-500">{item.label}</p>
              <p className="mt-1 text-2xl font-bold text-gray-900">{item.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              aria-pressed={filter === item.id}
              className={
                filter === item.id
                  ? "rounded-full bg-gray-900 px-3 py-1.5 text-xs font-medium text-white"
                  : "rounded-full bg-white px-3 py-1.5 text-xs font-medium text-gray-600 ring-1 ring-gray-200"
              }
            >
              {item.label}
              {item.id === "action" ? ` ${counts.action}` : ""}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="名前・メール・LINE名"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {message && <p className="mb-4 text-sm text-gray-700">{message}</p>}

      <Card>
        <CardContent className="p-0">
          {visible.length === 0 ? (
            <p className="p-12 text-center text-sm text-gray-400">
              {rows.length === 0
                ? "講師がまだいません"
                : filter === "action"
                  ? "要対応の講師はいません"
                  : "該当する講師がいません"}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="px-4 py-3 text-left font-medium text-gray-500">講師</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">プロフィール</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">公式LINE</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">結びつき</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">メニュー</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => {
                    const friend = friendLabel(row);
                    const link = linkLabel(row);
                    const menu = menuLabel(row);
                    return (
                      <tr key={row.id} className="border-b border-gray-50 align-top hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <InstructorAvatar name={row.fullName} src={row.avatarUrl} />
                            <div className="min-w-0">
                              <p className="font-medium text-gray-900">
                                {row.fullName || "名前未設定"}
                              </p>
                              <p className="truncate text-xs text-gray-500">{row.email}</p>
                              {row.lineName && (
                                <p className="truncate text-xs text-gray-400">LINE: {row.lineName}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            {pill(row.profileRegistered, row.profileRegistered ? "登録済" : "不足")}
                            {pill(row.isPublic, row.isPublic ? "公開" : "非公開")}
                          </div>
                          {row.profileMissing.length > 0 && (
                            <p className="mt-1.5 text-xs text-amber-800">
                              未入力: {row.profileMissing.join("・")}
                            </p>
                          )}
                          {row.profileRegistered && row.photoMissing && (
                            <p className="mt-1 text-xs text-gray-400">写真なし</p>
                          )}
                        </td>
                        <td className="px-4 py-3">{pill(friend.ok, friend.label)}</td>
                        <td className="px-4 py-3">
                          {pill(link.ok, link.label)}
                          {row.lineNote && (
                            <p className="mt-1.5 max-w-[16rem] text-xs text-amber-800">{row.lineNote}</p>
                          )}
                          {row.lineLinked !== "linked" && (
                            <div className="mt-2 flex items-center gap-2">
                              <LineFriendSelect
                                choices={lineChoices}
                                value={selectedLine[row.id] || ""}
                                onChange={(value) =>
                                  setSelectedLine((prev) => ({ ...prev, [row.id]: value }))
                                }
                                label={`${row.fullName || "講師"}に結ぶ公式LINE`}
                              />
                              <BindButton
                                pending={bindingKey?.startsWith(`${row.id}:`) === true}
                                onClick={() => {
                                  const lineUserId = selectedLine[row.id] || "";
                                  const choice = lineChoices.find(
                                    (item) => item.lineUserId === lineUserId
                                  );
                                  if (!choice) {
                                    window.alert("公式LINEの友だちを選んでください");
                                    return;
                                  }
                                  const confirmText = overwriteConfirm({
                                    profileName: row.fullName,
                                    profileHasLine: row.lineLinked !== "none",
                                    tiedToSomeoneElse: Boolean(
                                      choice.tiedToId && choice.tiedToId !== row.id
                                    ),
                                    tiedToName: choice.tiedToName,
                                  });
                                  void bind(row.id, lineUserId, confirmText);
                                }}
                              />
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {menu ? pill(menu.ok, menu.label) : <span className="text-xs text-gray-400">—</span>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href={`/admin/instructors/${row.id}`}
                            className="inline-flex items-center text-xs font-medium text-brand-600"
                          >
                            詳細
                            <ChevronRight className="h-3.5 w-3.5" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="mt-3 text-sm text-gray-500">
        結びついていない行で友だちを選び「結ぶ」を押すと、
        <Link href="/admin/line?tab=instructor" className="mx-1 font-medium text-brand-700 underline">
          公式LINE
        </Link>
        と同じ処理で講師メニューに切り替わります。既にある結びつきは、確認してから上書きします。
      </p>

      {unlinked.length > 0 && (
        <div className="mt-8">
          <h2 className="text-base font-semibold text-gray-900">
            講師メニューなのに、講師アカウントと結びついていない友だち
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            公式LINE側は講師フラグです。上の講師一覧には出ていません。
          </p>
          <Card className="mt-3">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      <th className="px-4 py-3 text-left font-medium text-gray-500">LINE名</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-500">状態</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-500">メモ</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-500">講師と結ぶ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unlinked.map((row) => (
                      <tr key={row.lineUserId} className="border-b border-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {row.displayName || "（名前なし）"}
                        </td>
                        <td className="px-4 py-3">
                          {pill(row.status === "followed", row.status === "followed" ? "友だち" : "ブロック")}
                        </td>
                        <td className="px-4 py-3 text-gray-600">{row.note}</td>
                        <td className="px-4 py-3">
                          <div className="flex min-w-[220px] items-center gap-2">
                            <ProfileSelect
                              profiles={instructorChoices}
                              value={selectedProfile[row.lineUserId] || ""}
                              onChange={(value) =>
                                setSelectedProfile((prev) => ({ ...prev, [row.lineUserId]: value }))
                              }
                              label={`${row.displayName || "この友だち"}に結ぶ講師`}
                              emptyLabel="講師を選ぶ"
                            />
                            <BindButton
                              pending={bindingKey?.endsWith(`:${row.lineUserId}`) === true}
                              onClick={() => {
                                const profileId = selectedProfile[row.lineUserId] || "";
                                const profile = instructorChoices.find((item) => item.id === profileId);
                                if (!profile) {
                                  window.alert("講師を選んでください");
                                  return;
                                }
                                const confirmText = overwriteConfirm({
                                  profileName: profile.fullName,
                                  profileHasLine: profile.hasLine,
                                  tiedToSomeoneElse: Boolean(row.tiedToName),
                                  tiedToName: row.tiedToName,
                                });
                                void bind(profile.id, row.lineUserId, confirmText);
                              }}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
