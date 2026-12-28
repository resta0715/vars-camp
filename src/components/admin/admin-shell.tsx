"use client";

import Link from "next/link";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Calendar,
  CalendarClock,
  FolderOpen,
  ArrowLeft,
  BookOpen,
  ClipboardList,
  MessageCircle,
  CalendarCheck,
  ListChecks,
  UserCheck,
} from "lucide-react";

const sidebarItems = [
  { href: "/admin", icon: LayoutDashboard, label: "ダッシュボード" },
  { href: "/admin/applications", icon: ClipboardList, label: "講師申込" },
  { href: "/admin/members", icon: Users, label: "会員管理" },
  { href: "/admin/members/check", icon: UserCheck, label: "視聴者チェック" },
  { href: "/admin/line", icon: MessageCircle, label: "公式LINE" },
  { href: "/admin/launch-jan", icon: CalendarCheck, label: "1月の日程調整" },
  { href: "/admin/instructors", icon: GraduationCap, label: "講師管理" },
  { href: "/admin/instructors/check", icon: ListChecks, label: "講師チェック" },
  { href: "/admin/seminars", icon: Calendar, label: "研修管理" },
  { href: "/admin/availability", icon: CalendarClock, label: "公開枠管理" },
  { href: "/admin/categories", icon: FolderOpen, label: "カテゴリ管理" },
];

type Props = {
  children: React.ReactNode;
  userLabel: string;
};

export function AdminShell({ children, userLabel }: Props) {
  return (
    <div className="flex min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-50 w-64 border-r border-gray-200 bg-white">
        <div className="flex h-16 items-center gap-2 border-b border-gray-200 px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg gradient-brand">
            <BookOpen className="h-4 w-4 text-white" />
          </div>
          <div>
            <span className="text-sm font-bold text-gray-900">Vアカデミー</span>
            <span className="ml-1 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
              ADMIN
            </span>
          </div>
        </div>

        <nav className="space-y-1 p-4">
          {sidebarItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900"
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="absolute bottom-0 w-full border-t border-gray-200 p-4">
          <p className="mb-2 text-xs text-gray-400">ログイン中: {userLabel}</p>
          <Link
            href="/"
            className="flex items-center gap-2 text-xs text-gray-500 hover:text-gray-700"
          >
            <ArrowLeft className="h-3 w-3" />
            サイトに戻る
          </Link>
        </div>
      </aside>

      <main className="ml-64 flex-1 bg-gray-50 p-8">{children}</main>
    </div>
  );
}
