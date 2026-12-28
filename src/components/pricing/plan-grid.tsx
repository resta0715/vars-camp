import Link from "next/link";
import { CheckCircle, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CheckoutButton } from "@/components/pricing/checkout-button";
import {
  SINGLE_SESSION_PRICE_YEN,
  UNLIMITED_PLANS,
  formatYen,
  isAcademyFreePeriod,
  isOpenSpecialEnabled,
  planBillingNote,
} from "@/lib/pricing";

const unlimitedFeatures = [
  "ライブ研修 参加し放題",
  "オンデマンド動画 見放題",
  "アーカイブ動画 見放題",
];

export function PlanGrid({ checkout = false }: { checkout?: boolean }) {
  const plans = UNLIMITED_PLANS.filter(
    (plan) => plan.id !== "open" || isOpenSpecialEnabled()
  );

  return (
    <div className="space-y-10">
      <div>
        <p className="text-center text-sm font-semibold tracking-wide text-brand-600">
          講習参加【無制限】
        </p>
        <div className="mx-auto mt-6 grid max-w-5xl gap-6 lg:grid-cols-3">
          {plans.map((plan) => (
            <Card
              key={plan.id}
              className={
                plan.featured
                  ? "relative border-2 border-brand-500 shadow-lg shadow-brand-100"
                  : "relative"
              }
            >
              {plan.featured && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="bg-brand-600 px-4 text-white">
                    <Star className="mr-1 h-3 w-3" />
                    初年度限定
                  </Badge>
                </div>
              )}
              <CardContent className="p-8">
                <h3 className="text-lg font-semibold text-gray-900">{plan.name}</h3>
                <p className="mt-1 text-sm text-gray-500">{plan.description}</p>
                <div className="mt-6">
                  <span className="text-4xl font-bold text-gray-900">
                    {formatYen(plan.priceYen)}
                  </span>
                  <span className="ml-1 text-sm text-gray-500">{plan.period}</span>
                </div>
                <p className="mt-2 text-sm font-medium text-brand-700">{planBillingNote(plan.id)}</p>
                <ul className="mt-6 space-y-3">
                  {unlimitedFeatures.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-sm text-gray-600">
                      <CheckCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-brand-500" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <div className="mt-8">
                  {checkout ? (
                    <CheckoutButton
                      plan={plan.id}
                      label={plan.featured ? "特別価格で始める" : "このプランで始める"}
                      featured={plan.featured}
                    />
                  ) : (
                    <Link href="/pricing" className="block">
                      <Button
                        className="w-full"
                        size="lg"
                        variant={plan.featured ? "default" : "outline"}
                      >
                        詳しく見る
                      </Button>
                    </Link>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        {checkout && (
          <p className="mx-auto mt-6 max-w-2xl text-center text-sm leading-relaxed text-gray-600">
            決済はカード番号で行います。電話の認証コード（Link）が出た場合は、画面いちばん下の「Link を使用せずに支払う」を押してください。
          </p>
        )}
      </div>

      <Card className="mx-auto max-w-5xl border-gray-200">
        <CardContent className="flex flex-col items-start justify-between gap-4 p-8 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold tracking-wide text-gray-500">
              講習参加【1回】
            </p>
            <h3 className="mt-1 text-xl font-semibold text-gray-900">単発参加</h3>
            <p className="mt-1 text-sm text-gray-500">
              気になる講習だけ、都度お申し込み。アカウント登録は無料です。
              {isAcademyFreePeriod()
                ? " 2027年2月までは単発参加も無料です。"
                : ""}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-3xl font-bold text-gray-900">
              {isAcademyFreePeriod() ? "無料" : formatYen(SINGLE_SESSION_PRICE_YEN)}
            </p>
            <p className="text-sm text-gray-500">
              {isAcademyFreePeriod()
                ? `2027年3月から ${formatYen(SINGLE_SESSION_PRICE_YEN)} /回（税込）`
                : "/回（税込）"}
            </p>
            <Link href="/seminars" className="mt-3 inline-block">
              <Button variant="outline">研修を探す</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
