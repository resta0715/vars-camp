"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatYmdJa, type SubscriptionCycle } from "@/lib/subscription-cycle";

type Props = {
  cycle: SubscriptionCycle;
  cancelAtPeriodEnd: boolean;
  pendingPlan: string | null;
  hasLine: boolean;
  hasCustomer: boolean;
};

export function SubscriptionManagePanel({
  cycle,
  cancelAtPeriodEnd,
  pendingPlan,
  hasLine,
  hasCustomer,
}: Props) {
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const run = async (action: "cancel" | "resume" | "change", plan?: "monthly" | "annual") => {
    setLoading(action);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/stripe/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, plan }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "更新に失敗しました");
        return;
      }
      if (action === "cancel") {
        setMessage(`解約を受け付けました。${formatYmdJa(cycle.lastYmd)} まで会員の権利が続きます。`);
      } else if (action === "resume") {
        setMessage("自動更新を再開しました。");
      } else {
        setMessage("満期日から新しいプランに切り替わります。");
      }
      window.location.reload();
    } catch {
      setError("通信に失敗しました");
    } finally {
      setLoading(null);
    }
  };

  const openPortal = async () => {
    setLoading("portal");
    setError(null);
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setError(data.error || "お支払い管理を開けませんでした");
        setLoading(null);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("通信に失敗しました");
      setLoading(null);
    }
  };

  const annual = cycle.plan === "annual" || cycle.plan === "open";
  const confirmCancel = () => {
    const ok = window.confirm(
      annual
        ? `満期（${formatYmdJa(cycle.lastYmd)}）までは使えます。翌年は更新されません。解約しますか？`
        : `この期間の終わり（${formatYmdJa(cycle.lastYmd)}）までは使えます。解約しますか？`
    );
    if (ok) void run("cancel");
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
      {hasCustomer && (
        <Button
          size="sm"
          variant="outline"
          className="border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
          onClick={openPortal}
          disabled={loading !== null}
        >
          {loading === "portal" ? "移動中..." : "カード・請求"}
        </Button>
      )}
      {cancelAtPeriodEnd ? (
        <Button
          size="sm"
          variant="outline"
          className="border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
          onClick={() => void run("resume")}
          disabled={loading !== null}
        >
          {loading === "resume" ? "処理中..." : "自動更新を再開"}
        </Button>
      ) : (
        <Button
          size="sm"
          variant="outline"
          className="border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
          onClick={confirmCancel}
          disabled={loading !== null || !cycle.canChangeOrCancel}
        >
          {loading === "cancel" ? "処理中..." : "解約する"}
        </Button>
      )}
      {annual && !cancelAtPeriodEnd && cycle.canChangeOrCancel && (
        <Button
          size="sm"
          variant="outline"
          className="border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
          onClick={() => {
            if (window.confirm("満期日から月払いに切り替えます。よろしいですか？")) {
              void run("change", "monthly");
            }
          }}
          disabled={loading !== null}
        >
          {loading === "change" ? "処理中..." : "満期後に月払いへ"}
        </Button>
      )}
      {cycle.plan === "monthly" && !cancelAtPeriodEnd && cycle.canChangeOrCancel && (
        <Button
          size="sm"
          variant="outline"
          className="border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
          onClick={() => {
            if (window.confirm("この期間の終わりから年払いに切り替えます。よろしいですか？")) {
              void run("change", "annual");
            }
          }}
          disabled={loading !== null}
        >
          {loading === "change" ? "処理中..." : "次月から年払いへ"}
        </Button>
      )}
      </div>
      {pendingPlan && (
        <p className="text-[10px] text-brand-100">
          満期後のプラン: {pendingPlan === "monthly" ? "月払い" : "年払い"}
        </p>
      )}
      {!hasLine && annual && (
        <p className="text-[10px] text-brand-100">
          満期の2ヶ月前の案内は、LINEログインしていると公式LINEに届きます。
        </p>
      )}
      {error && <p className="text-xs text-red-200">{error}</p>}
      {message && <p className="text-xs text-brand-100">{message}</p>}
    </div>
  );
}
