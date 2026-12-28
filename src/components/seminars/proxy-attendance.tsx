"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ProxyAttendance({
  seminarId,
  proxyName,
  locked,
}: {
  seminarId: string;
  proxyName: string | null;
  locked: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState(proxyName);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (clear: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/bookings/proxy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          clear ? { seminarId, clear: true } : { seminarId, email }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "代理の指定に失敗しました");
        setLoading(false);
        return;
      }
      setName(data.proxyName || null);
      setEmail("");
      router.refresh();
    } catch {
      setError("通信に失敗しました");
    }
    setLoading(false);
  };

  return (
    <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-4">
      <p className="text-sm font-semibold text-gray-900">代理出席</p>
      <p className="mt-1 text-xs leading-relaxed text-gray-500">
        同じサロン名で登録している会員を1名だけ指定できます。指定すると、その人がこの講習に入り、申し込んだ本人は入れません。枠は1つのままです。
      </p>
      {name && (
        <p className="mt-2 text-sm text-gray-800">
          代理: <span className="font-medium">{name}</span>
        </p>
      )}
      {locked ? (
        <p className="mt-2 text-xs text-gray-500">開始時刻を過ぎたので、変更できません。</p>
      ) : (
        <div className="mt-3 space-y-2">
          <Input
            type="email"
            value={email}
            placeholder="代理の会員のメールアドレス"
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button
            type="button"
            className="w-full"
            disabled={loading || !email.trim()}
            onClick={() => submit(false)}
          >
            {name ? "代理を変更する" : "代理を指定する"}
          </Button>
          {name && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full text-gray-500"
              disabled={loading}
              onClick={() => submit(true)}
            >
              代理を取り消す
            </Button>
          )}
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
