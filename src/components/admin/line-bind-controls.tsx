"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { lineBindLabel, type LineBindChoice, type ProfileBindChoice } from "@/lib/line-bind";

export function useAdminLineBind() {
  const router = useRouter();
  const [bindingKey, setBindingKey] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function bind(profileId: string, lineUserId: string, confirmText: string | null) {
    if (!profileId || !lineUserId) {
      setMessage("友だちと会員を選んでください");
      return;
    }
    if (confirmText && !window.confirm(confirmText)) return;

    const key = `${profileId}:${lineUserId}`;
    setBindingKey(key);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/line/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lineUserId, profileId }),
      });
      const data = (await res.json()) as {
        error?: string;
        memberName?: string;
        instructorName?: string;
      };
      if (!res.ok) {
        setMessage(data.error || "結びつけに失敗しました");
        return;
      }
      setMessage(`${data.memberName || data.instructorName || "会員"} と結びました`);
      router.refresh();
    } catch {
      setMessage("結びつけに失敗しました");
    } finally {
      setBindingKey(null);
    }
  }

  return { bind, bindingKey, message };
}

export function LineFriendSelect({
  choices,
  value,
  onChange,
  label,
}: {
  choices: LineBindChoice[];
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <select
      aria-label={label}
      className="h-8 min-w-[12rem] flex-1 rounded-md border border-gray-200 bg-white px-2 text-xs"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">友だちを選ぶ</option>
      {choices.map((choice) => (
        <option key={choice.lineUserId} value={choice.lineUserId}>
          {lineBindLabel(choice)}
        </option>
      ))}
    </select>
  );
}

export function ProfileSelect({
  profiles,
  value,
  onChange,
  label,
  emptyLabel,
}: {
  profiles: ProfileBindChoice[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  emptyLabel: string;
}) {
  return (
    <select
      aria-label={label}
      className="h-8 min-w-[12rem] flex-1 rounded-md border border-gray-200 bg-white px-2 text-xs"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">{emptyLabel}</option>
      {profiles.map((profile) => (
        <option key={profile.id} value={profile.id}>
          {profile.fullName || "名前未設定"}
          {profile.hasLine ? "（接続済）" : ""}
        </option>
      ))}
    </select>
  );
}

export function BindButton({
  pending,
  onClick,
}: {
  pending: boolean;
  onClick: () => void;
}) {
  return (
    <Button type="button" size="sm" variant="outline" disabled={pending} onClick={onClick}>
      {pending ? "処理中" : "結ぶ"}
    </Button>
  );
}
