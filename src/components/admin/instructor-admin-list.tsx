"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, GraduationCap, ChevronRight, ClipboardList, Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InstructorAvatar } from "@/components/instructors/instructor-avatar";

export type PendingApplicationItem = {
  id: string;
  full_name: string | null;
  email: string | null;
  salon_location: string | null;
  strengths: string | null;
  avatar_url: string | null;
  created_at: string;
};

export type InstructorAdminListItem = {
  id: string;
  href: string;
  full_name: string | null;
  email: string | null;
  salon_location: string | null;
  strengths: string | null;
  avatar_url: string | null;
  is_public: boolean;
  name_public: boolean;
  seminar_count: number;
  line_connected: boolean;
};

export function InstructorAdminList({
  instructors,
  pendingApplications,
  pendingError,
}: {
  instructors: InstructorAdminListItem[];
  pendingApplications: PendingApplicationItem[];
  pendingError?: string | null;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [actingId, setActingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return instructors;
    return instructors.filter(
      (instructor) =>
        instructor.full_name?.toLowerCase().includes(q) ||
        instructor.email?.toLowerCase().includes(q) ||
        instructor.salon_location?.toLowerCase().includes(q) ||
        instructor.strengths?.toLowerCase().includes(q)
    );
  }, [instructors, search]);

  const pending = useMemo(() => {
    const visible = pendingApplications.filter((row) => !hiddenIds.includes(row.id));
    const q = search.trim().toLowerCase();
    if (!q) return visible;
    return visible.filter(
      (row) =>
        row.full_name?.toLowerCase().includes(q) ||
        row.email?.toLowerCase().includes(q) ||
        row.salon_location?.toLowerCase().includes(q) ||
        row.strengths?.toLowerCase().includes(q)
    );
  }, [pendingApplications, hiddenIds, search]);

  const review = async (row: PendingApplicationItem, status: "approved" | "rejected") => {
    const label = status === "approved" ? "承認" : "却下";
    if (!confirm(`${row.full_name || "この方"} さんの申込を${label}しますか？`)) return;
    setActingId(row.id);
    const response = await fetch("/api/admin/applications/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: "guest", id: row.id, status }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      alert("更新に失敗しました: " + (result.error || "不明なエラー"));
      setActingId(null);
      return;
    }
    setHiddenIds((ids) => [...ids, row.id]);
    setActingId(null);
    router.refresh();
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">講師管理</h1>
        <div className="flex items-center gap-3">
          <Link href="/admin/instructors/check" className="text-sm font-medium text-brand-600 hover:underline">
            講師チェック
          </Link>
          <Badge variant="secondary">{instructors.length}名</Badge>
        </div>
      </div>

      {pendingError && (
        <Card className="mb-6 border-red-200 bg-red-50">
          <CardContent className="py-4 text-sm text-red-700">
            未承認の申込を読み込めませんでした。{pendingError}
          </CardContent>
        </Card>
      )}

      {pending.length > 0 && (
        <div className="mb-6 space-y-3">
          <Card className="border-amber-200 bg-amber-50">
            <CardContent className="flex items-center gap-3 py-4">
              <ClipboardList className="h-5 w-5 text-amber-700" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-amber-900">
                  講師申込が {pending.length}件、まだ承認されていません
                </p>
                <p className="text-xs text-amber-800">
                  下のカードが未承認の人です。承認すると、この下の講師一覧に加わります。
                </p>
              </div>
            </CardContent>
          </Card>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pending.map((row) => (
              <Card key={row.id} className="border-amber-200">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-4">
                    <InstructorAvatar name={row.full_name} src={row.avatar_url} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-semibold text-gray-900">
                          {row.full_name || "名前未設定"}
                        </p>
                        <Badge className="flex-shrink-0 bg-amber-100 text-amber-800 hover:bg-amber-100">
                          未承認
                        </Badge>
                      </div>
                      <p className="truncate text-xs text-gray-500">{row.email}</p>
                      {row.salon_location && (
                        <p className="mt-0.5 text-xs text-gray-400">{row.salon_location}</p>
                      )}
                    </div>
                  </div>
                  {row.strengths && (
                    <p className="mt-3 line-clamp-2 text-xs text-gray-500">{row.strengths}</p>
                  )}
                  <p className="mt-2 text-xs text-gray-400">
                    {new Date(row.created_at).toLocaleString("ja-JP")}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
                    <Button
                      size="sm"
                      disabled={actingId === row.id}
                      onClick={() => review(row, "approved")}
                    >
                      <Check className="mr-1 h-3.5 w-3.5" />
                      承認
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={actingId === row.id}
                      onClick={() => review(row, "rejected")}
                    >
                      <X className="mr-1 h-3.5 w-3.5" />
                      却下
                    </Button>
                    <Link
                      href="/admin/applications?status=pending"
                      className="ml-auto inline-flex items-center text-xs font-medium text-brand-600"
                    >
                      申込内容
                      <ChevronRight className="ml-0.5 h-3.5 w-3.5" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      <div className="mb-6">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="名前・メール・拠点・強みで検索"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <GraduationCap className="mx-auto h-12 w-12 text-gray-300" />
            <p className="mt-4 text-gray-400">
              {instructors.length === 0
                ? "講師がまだいません。講師申込を承認すると、ここに表示されます。"
                : "該当する講師がいません"}
            </p>
            {instructors.length === 0 && (
              <Link
                href="/admin/applications"
                className="mt-3 inline-block text-sm font-medium text-brand-600 hover:underline"
              >
                講師申込を確認する
              </Link>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((inst) => (
            <Link key={inst.id} href={inst.href} className="block">
              <Card className="h-full cursor-pointer transition-shadow hover:shadow-md">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-4">
                    <InstructorAvatar name={inst.full_name} src={inst.avatar_url} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-gray-900 truncate">
                          {inst.full_name || "名前未設定"}
                        </p>
                        <Badge
                          variant="secondary"
                          className={
                            inst.is_public
                              ? "flex-shrink-0 bg-green-100 text-green-700"
                              : "flex-shrink-0 bg-gray-100 text-gray-500"
                          }
                        >
                          {inst.is_public ? "公開" : "非公開"}
                        </Badge>
                        {inst.is_public && !inst.name_public && (
                          <Badge
                            variant="secondary"
                            className="flex-shrink-0 bg-amber-50 text-amber-800"
                          >
                            名前非表示
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 truncate">{inst.email}</p>
                      {inst.salon_location && (
                        <p className="mt-0.5 text-xs text-gray-400">{inst.salon_location}</p>
                      )}
                    </div>
                  </div>
                  {inst.strengths && (
                    <p className="mt-3 text-xs text-gray-500 line-clamp-2">{inst.strengths}</p>
                  )}
                  <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                    <span className="text-xs text-gray-400">
                      研修数 {inst.seminar_count}件
                      {" ・ "}
                      {inst.line_connected ? "LINE接続済" : "LINE未接続"}
                    </span>
                    <span className="inline-flex items-center text-xs font-medium text-brand-600">
                      詳細を見る
                      <ChevronRight className="ml-0.5 h-3.5 w-3.5" />
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
