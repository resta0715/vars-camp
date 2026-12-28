"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TermsConsent } from "@/components/legal/terms-consent";
import { createClient } from "@/lib/supabase/client";
import { viewerSeminarPrice } from "@/lib/pricing";

interface BookingButtonProps {
  seminarId: string;
  isLoggedIn: boolean;
  isSubscriber: boolean;
  isBooked: boolean;
  isFull: boolean;
  price: number;
  seminarType: string;
}

export function BookingButton({
  seminarId,
  isLoggedIn,
  isSubscriber,
  isBooked,
  isFull,
  price,
}: BookingButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [booked, setBooked] = useState(isBooked);
  const [error, setError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);

  const displayPrice = viewerSeminarPrice(price);

  const handleBook = async () => {
    if (!isLoggedIn) {
      router.push(`/auth/salon?redirect=/seminars/${seminarId}`);
      return;
    }
    if (!agreed) {
      setError("視聴者向け利用規約に同意してください");
      return;
    }

    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    if (isSubscriber || displayPrice === 0) {
      const { error: insertError } = await supabase.from("bookings").insert({
        user_id: user.id,
        seminar_id: seminarId,
        status: "confirmed",
        paid_amount: 0,
      });

      if (insertError) {
        if (insertError.code === "23505") {
          setError("すでに予約済みです");
        } else {
          setError("予約に失敗しました: " + insertError.message);
        }
      } else {
        setBooked(true);
      }
      setLoading(false);
      router.refresh();
      return;
    }

    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: "seminar", seminarId }),
      });
      const data = await res.json();
      if (res.status === 401) {
        router.push(`/auth/salon?redirect=/seminars/${seminarId}`);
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

  const handleCancel = async () => {
    if (!confirm("予約をキャンセルしますか？")) return;
    setLoading(true);

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from("bookings")
      .update({ status: "cancelled" })
      .eq("seminar_id", seminarId)
      .eq("user_id", user.id);

    setBooked(false);
    setLoading(false);
    router.refresh();
  };

  if (booked) {
    return (
      <div className="space-y-3">
        <Button className="w-full bg-green-600 hover:bg-green-700" disabled>
          <CheckCircle className="mr-2 h-4 w-4" />
          予約済み
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="w-full text-red-500 hover:text-red-600"
          onClick={handleCancel}
          disabled={loading}
        >
          キャンセルする
        </Button>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <Button className="w-full" size="lg" onClick={handleBook}>
        <LogIn className="mr-2 h-4 w-4" />
        ログインして予約
      </Button>
    );
  }

  return (
    <div className="space-y-3">
      <TermsConsent
        checked={agreed}
        onChange={setAgreed}
        href="/terms"
        label="視聴者向け利用規約・視聴ルール"
        description="録画・転載の禁止、返金、視聴情報の管理を含みます。"
        disabled={loading || isFull}
      />
      <Button
        className="w-full"
        size="lg"
        onClick={handleBook}
        disabled={loading || isFull || !agreed}
      >
        {loading
          ? "処理中..."
          : isFull
            ? "満席"
            : isSubscriber || displayPrice === 0
              ? "参加予約する"
              : `¥${displayPrice.toLocaleString()} で参加予約`}
      </Button>
      {error && <p className="text-center text-xs text-red-600">{error}</p>}
    </div>
  );
}
