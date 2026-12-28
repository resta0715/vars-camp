import {
  addMonths,
  lastDayOfMonth,
  parseYmd,
  startOfJstDay,
  toJstYmd,
} from "@/lib/academy-schedule";
import type { SubscriptionPlanId } from "@/lib/pricing";

export function isAnnualAutoRenewPlan(
  plan: string | null | undefined
): plan is "annual" | "open" {
  return plan === "annual" || plan === "open";
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function ymd(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function formatYmdJa(value: string): string {
  const parsed = parseYmd(value);
  if (!parsed) return value;
  return `${parsed.year}年${parsed.month}月${parsed.day}日`;
}

/** Stripe の period_end（次期間の開始）を、会員が使える最終日にする */
export function exclusiveEndToLastYmd(exclusiveEnd: Date | string): string {
  return toJstYmd(new Date(new Date(exclusiveEnd).getTime() - 1000));
}

function addMonthsKeepingDay(value: string, delta: number): string {
  const parsed = parseYmd(value);
  if (!parsed) return value;
  const shifted = addMonths(parsed.year, parsed.month, delta);
  const day = Math.min(parsed.day, lastDayOfMonth(shifted.year, shifted.month));
  return ymd(shifted.year, shifted.month, day);
}

/**
 * 年払い・OPEN の次回更新時点（この瞬間から次の1年が始まる）。
 * 無料期間中は、初回課金日の1年後。
 */
export function nextRenewalExclusiveAt(options: {
  status: string;
  plan: SubscriptionPlanId | string | null | undefined;
  currentPeriodEnd: Date | string;
}): Date {
  const end = new Date(options.currentPeriodEnd);
  if (options.status === "trialing" && isAnnualAutoRenewPlan(options.plan)) {
    const endYmd = toJstYmd(end);
    const parsed = parseYmd(endYmd);
    if (!parsed) return end;
    return startOfJstDay(parsed.year + 1, parsed.month, parsed.day);
  }
  return end;
}

export type SubscriptionCycle = {
  plan: SubscriptionPlanId | string | null;
  lastYmd: string;
  deadlineYmd: string;
  alertYmd: string;
  canChangeOrCancel: boolean;
  requiresPreviousMonth: boolean;
};

/** 満期日の前月の末日が、変更・解約の締切 */
export function changeDeadlineYmd(lastYmd: string): string {
  const parsed = parseYmd(lastYmd);
  if (!parsed) return lastYmd;
  const prev = addMonths(parsed.year, parsed.month, -1);
  return ymd(prev.year, prev.month, lastDayOfMonth(prev.year, prev.month));
}

/** 登録日（満期）から2ヶ月前 */
export function renewalAlertYmd(lastYmd: string): string {
  return addMonthsKeepingDay(lastYmd, -2);
}

export function buildSubscriptionCycle(options: {
  plan: SubscriptionPlanId | string | null | undefined;
  status: string;
  currentPeriodEnd: Date | string | null | undefined;
  now?: Date;
}): SubscriptionCycle | null {
  if (!options.currentPeriodEnd) return null;

  const requiresPreviousMonth = isAnnualAutoRenewPlan(options.plan);
  const exclusive = requiresPreviousMonth
    ? nextRenewalExclusiveAt({
        status: options.status,
        plan: options.plan,
        currentPeriodEnd: options.currentPeriodEnd,
      })
    : new Date(options.currentPeriodEnd);
  const lastYmd = exclusiveEndToLastYmd(exclusive);
  const deadlineYmd = requiresPreviousMonth
    ? changeDeadlineYmd(lastYmd)
    : lastYmd;
  const today = toJstYmd(options.now ?? new Date());

  return {
    plan: options.plan ?? null,
    lastYmd,
    deadlineYmd,
    alertYmd: renewalAlertYmd(lastYmd),
    canChangeOrCancel: today <= deadlineYmd,
    requiresPreviousMonth,
  };
}

export function tooLateMessage(cycle: SubscriptionCycle): string {
  return `プラン変更・解約は満期の前月（${formatYmdJa(cycle.deadlineYmd)}）までです。今回の更新は止まりません。`;
}
