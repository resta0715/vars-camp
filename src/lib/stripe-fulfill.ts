import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { SUBSCRIPTION_ACCESS_STATUSES } from "@/lib/pricing";
import { inferPlanFromPrice, priceIdForPlan } from "@/lib/stripe-plan-change";

type DbSubscriptionStatus =
  | "active"
  | "cancelled"
  | "past_due"
  | "trialing"
  | "incomplete";

function mapStripeStatus(status: Stripe.Subscription.Status): DbSubscriptionStatus {
  switch (status) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
      return "past_due";
    case "incomplete":
    case "incomplete_expired":
      return "incomplete";
    case "canceled":
    case "unpaid":
    case "paused":
    default:
      return "cancelled";
  }
}

function grantsAccess(status: DbSubscriptionStatus): boolean {
  return (SUBSCRIPTION_ACCESS_STATUSES as readonly string[]).includes(status);
}

async function resolveUserId(options: {
  userId?: string | null;
  customerId?: string | null;
}): Promise<string | null> {
  if (options.userId) return options.userId;
  if (!options.customerId) return null;

  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("id")
    .eq("stripe_customer_id", options.customerId)
    .maybeSingle();
  return data?.id ?? null;
}

async function syncProfileAccess(options: {
  userId: string;
  customerId: string | null;
  access: boolean;
}) {
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id, role, stripe_customer_id")
    .eq("id", options.userId)
    .single();

  if (!profile) return;

  const patch: Record<string, unknown> = {};
  if (options.customerId && profile.stripe_customer_id !== options.customerId) {
    patch.stripe_customer_id = options.customerId;
  }
  if (options.access && profile.role === "free") {
    patch.role = "subscriber";
  }
  if (!options.access && profile.role === "subscriber") {
    patch.role = "free";
  }
  if (Object.keys(patch).length === 0) return;

  await admin.from("profiles").update(patch).eq("id", options.userId);
}

export async function fulfillStripeSubscription(
  subscription: Stripe.Subscription,
  fallbackUserId?: string | null
) {
  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;
  const userId = await resolveUserId({
    userId: subscription.metadata?.user_id || fallbackUserId,
    customerId,
  });
  if (!userId) {
    throw new Error(`subscription ${subscription.id} に user_id がありません`);
  }

  const status = mapStripeStatus(subscription.status);
  const priceId = subscription.items.data[0]?.price?.id ?? null;
  const admin = createAdminClient();

  const { data: existing } = await admin
    .from("subscriptions")
    .select("id, plan, pending_plan")
    .eq("stripe_subscription_id", subscription.id)
    .maybeSingle();

  const plan =
    inferPlanFromPrice(priceId, subscription.metadata?.plan) ?? existing?.plan ?? null;
  const pendingMatches =
    existing?.pending_plan &&
    priceId &&
    priceId === priceIdForPlan(existing.pending_plan === "open" ? "annual" : existing.pending_plan);

  const row = {
    user_id: userId,
    stripe_subscription_id: subscription.id,
    stripe_price_id: priceId,
    plan,
    status,
    cancel_at_period_end: subscription.cancel_at_period_end,
    pending_plan: pendingMatches ? null : existing?.pending_plan ?? null,
    current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
    current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  };

  if (existing) {
    const { error } = await admin.from("subscriptions").update(row).eq("id", existing.id);
    if (error) throw error;
  } else {
    const { error } = await admin.from("subscriptions").insert(row);
    if (error) throw error;
  }

  await syncProfileAccess({
    userId,
    customerId,
    access: grantsAccess(status),
  });
}

export async function fulfillSeminarPayment(options: {
  userId: string;
  seminarId: string;
  paymentIntentId: string | null;
  paidAmount: number;
}) {
  const admin = createAdminClient();
  const { error } = await admin.from("bookings").insert({
    user_id: options.userId,
    seminar_id: options.seminarId,
    status: "confirmed",
    payment_intent_id: options.paymentIntentId,
    paid_amount: options.paidAmount,
  });

  if (error && error.code !== "23505") {
    throw error;
  }
}

export async function fulfillCheckoutSession(session: Stripe.Checkout.Session) {
  const userId =
    session.client_reference_id || session.metadata?.user_id || null;

  if (session.mode === "subscription" && session.subscription) {
    const stripe = (await import("@/lib/stripe")).getStripe();
    const subscriptionId =
      typeof session.subscription === "string"
        ? session.subscription
        : session.subscription.id;
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    await fulfillStripeSubscription(subscription, userId);
    return;
  }

  if (session.mode === "payment" && session.metadata?.seminar_id) {
    const resolvedUserId = await resolveUserId({
      userId,
      customerId:
        typeof session.customer === "string"
          ? session.customer
          : session.customer?.id ?? null,
    });
    if (!resolvedUserId) {
      throw new Error(`checkout ${session.id} に user_id がありません`);
    }
    const paymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id ?? null;
    await fulfillSeminarPayment({
      userId: resolvedUserId,
      seminarId: session.metadata.seminar_id,
      paymentIntentId,
      paidAmount: session.amount_total ?? 0,
    });
  }
}

/** 決済画面から戻ったとき用。webhook が遅れても会員反映する */
export async function fulfillCheckoutSessionForUser(
  sessionId: string,
  expectedUserId: string
): Promise<void> {
  if (!sessionId.startsWith("cs_")) return;

  const { getStripe } = await import("@/lib/stripe");
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.status !== "complete") return;

  const owner = session.client_reference_id || session.metadata?.user_id || null;
  if (owner !== expectedUserId) return;

  await fulfillCheckoutSession(session);
}

export async function fulfillCustomerSubscriptionsForUser(
  customerId: string,
  expectedUserId: string
): Promise<void> {
  const { getStripe } = await import("@/lib/stripe");
  const stripe = getStripe();
  const list = await stripe.subscriptions.list({
    customer: customerId,
    status: "all",
    limit: 10,
  });

  for (const subscription of list.data) {
    const status = mapStripeStatus(subscription.status);
    if (!grantsAccess(status)) continue;
    await fulfillStripeSubscription(subscription, expectedUserId);
  }
}
