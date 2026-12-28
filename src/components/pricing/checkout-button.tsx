"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { SubscriptionPlanId } from "@/lib/pricing";

export function CheckoutButton({
  plan,
  label,
  featured = false,
}: {
  plan: SubscriptionPlanId;
  label: string;
  featured?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startCheckout = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (res.status === 401) {
        router.push("/auth/salon?redirect=/pricing");
        return;
      }
      if (!res.ok || !data.url) {
        setError(data.error || "決済ページを開けませんでした");
        setLoading(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("通信に失敗しました");
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <Button
        className="w-full"
        size="lg"
        variant={featured ? "default" : "outline"}
        onClick={startCheckout}
        disabled={loading}
      >
        {loading ? "決済ページへ移動中..." : label}
      </Button>
      {error && <p className="text-center text-xs text-red-600">{error}</p>}
    </div>
  );
}
