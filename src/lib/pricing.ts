import { startOfJstDay } from "@/lib/academy-schedule";

export const SINGLE_SESSION_PRICE_YEN = 2200;
export const MONTHLY_PRICE_YEN = 3300;
export const ANNUAL_PRICE_YEN = 33000;
export const OPEN_ANNUAL_PRICE_YEN = 22000;
export const MONTHLY_YEARLY_TOTAL_YEN = MONTHLY_PRICE_YEN * 12;
export const OPEN_DISCOUNT_YEN = ANNUAL_PRICE_YEN - OPEN_ANNUAL_PRICE_YEN;

export type SubscriptionPlanId = "monthly" | "annual" | "open";

export function formatYen(amount: number): string {
  return `¥${amount.toLocaleString("ja-JP")}`;
}

export function isOpenSpecialEnabled(): boolean {
  return process.env.NEXT_PUBLIC_OPEN_SPECIAL_ENABLED !== "false";
}

/** 月払い・OPEN特別の初回課金（2027年3月1日 0時 JST） */
export function monthlyFirstChargeAt(): Date {
  return startOfJstDay(2027, 3, 1);
}

/** 2027年2月末までは、講習の単発参加も無料 */
export function isAcademyFreePeriod(now = new Date()): boolean {
  return now.getTime() < monthlyFirstChargeAt().getTime();
}

export function viewerSeminarPrice(
  price: number | null | undefined,
  now = new Date()
): number {
  if (isAcademyFreePeriod(now)) return 0;
  return price ?? 0;
}

/** 年払いの初回課金（2027年3月1日 0時 JST） */
export function annualFirstChargeAt(): Date {
  return startOfJstDay(2027, 3, 1);
}

export function firstChargeAt(plan: SubscriptionPlanId): Date {
  return plan === "annual" ? annualFirstChargeAt() : monthlyFirstChargeAt();
}

/** Stripe Checkout の trial_end（秒）。すでに初回課金日を過ぎていれば null */
export function subscriptionTrialEndUnix(
  plan: SubscriptionPlanId,
  now = new Date()
): number | null {
  const chargeAt = firstChargeAt(plan);
  if (now.getTime() >= chargeAt.getTime()) return null;
  return Math.floor(chargeAt.getTime() / 1000);
}

export function planBillingNote(plan: SubscriptionPlanId, now = new Date()): string {
  const beforeMonthly = now.getTime() < monthlyFirstChargeAt().getTime();
  const beforeAnnual = now.getTime() < annualFirstChargeAt().getTime();

  if (plan === "monthly") {
    return beforeMonthly
      ? "2027年2月までは無料。2027年3月から月額発生。解約はその月の満了まで使える"
      : `年間 ${formatYen(MONTHLY_YEARLY_TOTAL_YEN)}`;
  }
  if (plan === "annual") {
    return beforeAnnual
      ? "年払い自動更新。2027年2月までは無料、3月から年額。変更・解約は満期の前月まで"
      : "年払い自動更新。変更・解約は満期の前月まで";
  }
  return beforeMonthly
    ? "年払い自動更新。初年度22,000円（2027年3月〜2月末）、2年目から33,000円。変更・解約は満期の前月まで"
    : `年払い自動更新。初年度 ${formatYen(OPEN_ANNUAL_PRICE_YEN)}、2年目から ${formatYen(ANNUAL_PRICE_YEN)}。変更・解約は満期の前月まで`;
}

export const UNLIMITED_PLANS = [
  {
    id: "monthly" as const,
    name: "通常 毎月支払い",
    priceYen: MONTHLY_PRICE_YEN,
    period: "/月（税込）",
    description: "講習参加 無制限",
    featured: false,
  },
  {
    id: "annual" as const,
    name: "通常 1年分支払い",
    priceYen: ANNUAL_PRICE_YEN,
    period: "/年（税込）",
    description: "講習参加 無制限",
    featured: false,
  },
  {
    id: "open" as const,
    name: "OPEN特別価格",
    priceYen: OPEN_ANNUAL_PRICE_YEN,
    period: "/年（税込）",
    description: "講習参加 無制限",
    featured: true,
  },
];

export const SUBSCRIPTION_ACCESS_STATUSES = [
  "active",
  "trialing",
  "past_due",
] as const;
