import type Stripe from "stripe";
import { getAnnualPriceId, getMonthlyPriceId, getStripe } from "@/lib/stripe";
import type { SubscriptionPlanId } from "@/lib/pricing";

export function priceIdForPlan(plan: SubscriptionPlanId): string | null {
  return plan === "monthly" ? getMonthlyPriceId() : getAnnualPriceId();
}

export function inferPlanFromPrice(
  priceId: string | null | undefined,
  metadataPlan?: string | null
): SubscriptionPlanId | null {
  if (metadataPlan === "monthly" || metadataPlan === "annual" || metadataPlan === "open") {
    return metadataPlan;
  }
  if (priceId && priceId === getMonthlyPriceId()) return "monthly";
  if (priceId && priceId === getAnnualPriceId()) return "annual";
  return null;
}

export async function schedulePlanChangeAtPeriodEnd(
  subscription: Stripe.Subscription,
  nextPlan: "monthly" | "annual"
) {
  const stripe = getStripe();
  const nextPriceId = priceIdForPlan(nextPlan);
  const currentItem = subscription.items.data[0];
  const currentPriceId = currentItem?.price?.id;
  if (!nextPriceId || !currentItem || !currentPriceId) {
    throw new Error("料金プランが設定されていません");
  }
  if (currentPriceId === nextPriceId) {
    throw new Error("すでに同じ支払い周期です");
  }

  const periodEnd = subscription.current_period_end;
  const existingScheduleId =
    typeof subscription.schedule === "string"
      ? subscription.schedule
      : subscription.schedule?.id ?? null;

  const schedule = existingScheduleId
    ? await stripe.subscriptionSchedules.retrieve(existingScheduleId)
    : await stripe.subscriptionSchedules.create({
        from_subscription: subscription.id,
      });

  const currentPhase = schedule.phases[0];
  if (!currentPhase) {
    throw new Error("現在の契約期間を取得できませんでした");
  }

  await stripe.subscriptionSchedules.update(schedule.id, {
    end_behavior: "release",
    phases: [
      {
        items: [{ price: currentPriceId, quantity: 1 }],
        start_date: currentPhase.start_date,
        end_date: periodEnd,
        proration_behavior: "none",
      },
      {
        items: [{ price: nextPriceId, quantity: 1 }],
        iterations: 1,
        proration_behavior: "none",
      },
    ],
  });
}
