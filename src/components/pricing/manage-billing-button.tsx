"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function ManageBillingButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openPortal = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setError(data.error || "お支払い管理を開けませんでした");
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
    <div className="space-y-1">
      <Button
        size="sm"
        variant="outline"
        className="border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
        onClick={openPortal}
        disabled={loading}
      >
        {loading ? "移動中..." : "お支払い管理"}
      </Button>
      {error && <p className="text-xs text-red-200">{error}</p>}
    </div>
  );
}
