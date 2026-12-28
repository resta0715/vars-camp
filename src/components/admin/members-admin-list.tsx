"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
import type { AdminLineOnlyViewer, AdminMemberRow, AdminMemberRole } from "@/lib/admin-members";
import type { UserRole } from "@/types/database";

const VIEWER_ROLES: AdminMemberRole[] = ["subscriber", "free"];

const roleConfig: Record<UserRole, { label: string; color: string }> = {
  admin: { label: "管理者", color: "bg-red-100 text-red-700" },
  instructor: { label: "講師", color: "bg-green-100 text-green-700" },
  subscriber: { label: "サブスク", color: "bg-brand-100 text-brand-700" },
  free: { label: "無料", color: "bg-gray-100 text-gray-600" },
};

export function MembersAdminList({
  members: initialMembers,
  lineOnly,
}: {
  members: AdminMemberRow[];
  lineOnly: AdminLineOnlyViewer[];
}) {
  const router = useRouter();
  const [members, setMembers] = useState(initialMembers);
  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState<string | null>(null);

  const updateRole = async (userId: string, newRole: UserRole) => {
    if (!confirm(`このユーザーの権限を「${roleConfig[newRole].label}」に変更しますか？`)) return;

    const supabase = createClient();
    const { error } = await supabase.from("profiles").update({ role: newRole }).eq("id", userId);

    if (error) {
      alert("更新に失敗しました: " + error.message);
      return;
    }

    setMembers((prev) => {
      if (!VIEWER_ROLES.includes(newRole as AdminMemberRole)) {
        return prev.filter((m) => m.id !== userId);
      }
      return prev.map((m) => (m.id === userId ? { ...m, role: newRole as AdminMemberRole } : m));
    });
    router.refresh();
  };

  const filtered = members.filter((m) => {
    const q = search.toLowerCase();
    const matchSearch =
      !search ||
      m.full_name?.toLowerCase().includes(q) ||
      m.email?.toLowerCase().includes(q) ||
      m.salon_name?.toLowerCase().includes(q) ||
      m.phone?.includes(search) ||
      m.line_user_id?.toLowerCase().includes(q) ||
      m.line_display_name?.toLowerCase().includes(q);
    const matchRole = !filterRole || m.role === filterRole;
    return matchSearch && matchRole;
  });

  const filteredLine = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return lineOnly;
    return lineOnly.filter(
      (row) =>
        row.display_name?.toLowerCase().includes(q) || row.line_user_id.toLowerCase().includes(q)
    );
  }, [lineOnly, search]);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">会員管理</h1>
        <div className="flex gap-2">
          <Badge variant="secondary">視聴者 {members.length}名</Badge>
          <Badge variant="outline">公式LINEのみ {lineOnly.length}名</Badge>
        </div>
      </div>
      <p className="mb-6 text-sm text-gray-500">
        視聴者（サブスク・無料）です。講師は
        <Link href="/admin/instructors" className="mx-1 font-medium text-brand-600 hover:underline">
          講師管理
        </Link>
        にあります。公式LINEの友だち追加だけで、サイト登録がまだの人も下に出します。
      </p>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="名前・LINE名・LINE ID・電話・メール・サロン名で検索"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          <Button
            variant={filterRole === null ? "default" : "outline"}
            size="sm"
            onClick={() => setFilterRole(null)}
          >
            すべて
          </Button>
          {VIEWER_ROLES.map((role) => (
            <Button
              key={role}
              variant={filterRole === role ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterRole(role === filterRole ? null : role)}
            >
              {roleConfig[role].label}
            </Button>
          ))}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="p-12 text-center text-gray-400">該当する視聴者がいません</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="px-4 py-3 text-left font-medium text-gray-500">名前</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">登録日</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">LINE</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">電話</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">メール</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">サロン</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">権限</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((m) => {
                    const rc = roleConfig[m.role];
                    return (
                      <tr key={m.id} className="border-b border-gray-50 hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
                              {m.full_name?.charAt(0) || "?"}
                            </div>
                            <div>
                              <span className="font-medium text-gray-900">{m.full_name || "未設定"}</span>
                              {m.line_display_name && m.line_display_name !== m.full_name && (
                                <p className="text-xs text-gray-400">LINE: {m.line_display_name}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                          {m.created_at ? new Date(m.created_at).toLocaleDateString("ja-JP") : "-"}
                        </td>
                        <td className="px-4 py-3 text-gray-500">
                          <p className="font-mono text-[11px]">
                            {m.line_user_id || (m.auth_provider === "line" ? "未取得" : "-")}
                          </p>
                          {m.lineNote && <p className="mt-1 text-xs text-amber-800">{m.lineNote}</p>}
                        </td>
                        <td className="px-4 py-3 text-gray-500">{m.phone || "-"}</td>
                        <td className="px-4 py-3 text-gray-500">{m.email || "-"}</td>
                        <td className="px-4 py-3 text-gray-500">{m.salon_name || "-"}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${rc.color}`}
                          >
                            {rc.label}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={m.role}
                            onChange={(e) => updateRole(m.id, e.target.value as UserRole)}
                            className="rounded border border-gray-200 px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-brand-500"
                          >
                            <option value="free">無料</option>
                            <option value="subscriber">サブスク</option>
                            <option value="instructor">講師</option>
                            <option value="admin">管理者</option>
                          </select>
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

      <div className="mt-8">
        <h2 className="text-base font-semibold text-gray-900">公式LINEの視聴者登録（サイト未登録）</h2>
        <p className="mt-1 text-sm text-gray-500">
          公式LINEを友だち追加した視聴者です。上の会員一覧にはまだ出ていません。結びつきは
          <Link href="/admin/members/check" className="mx-1 font-medium text-brand-600 hover:underline">
            視聴者チェック
          </Link>
          からできます。
        </p>
        <Card className="mt-3">
          <CardContent className="p-0">
            {filteredLine.length === 0 ? (
              <div className="p-12 text-center text-gray-400">該当する公式LINE登録はありません</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      <th className="px-4 py-3 text-left font-medium text-gray-500">LINE名</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-500">友だち追加</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-500">LINE ID</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-500">メモ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLine.map((row) => (
                      <tr key={row.line_user_id} className="border-b border-gray-50 hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {row.display_name || "（名前なし）"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                          {row.followed_at
                            ? new Date(row.followed_at).toLocaleDateString("ja-JP")
                            : "-"}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-gray-500">
                          {row.line_user_id}
                        </td>
                        <td className="px-4 py-3 text-gray-600">{row.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
