import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { SUBSCRIPTION_ACCESS_STATUSES } from "@/lib/pricing";
import {
  buildSubscriptionCycle,
  tooLateMessage,
} from "@/lib/subscription-cycle";
import { inferPlanFromPrice, schedulePlanChangeAtPeriodEnd } from "@/lib/stripe-plan-change";
import { fulfillStripeSubscription } from "@/lib/stripe-fulfill";

type ActionBody = {
  action?: "cancel" | "resume" | "change";
  plan?: "monthly" | "annual";
};

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  let body: ActionBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  const { data: row } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("user_id", user.id)
    .in("status", [...SUBSCRIPTION_ACCESS_STATUSES])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!row?.stripe_subscription_id) {
    return NextResponse.json({ error: "有効なサブスクがありません" }, { status: 400 });
  }

  const stripe = getStripe();
  const subscription = await stripe.subscriptions.retrieve(row.stripe_subscription_id);
  const plan =
    inferPlanFromPrice(subscription.items.data[0]?.price?.id, row.plan || subscription.metadata?.plan) ??
    row.plan;
  const cycle = buildSubscriptionCycle({
    plan,
    status: subscription.status,
    currentPeriodEnd: new Date(subscription.current_period_end * 1000),
  });

  try {
    if (body.action === "cancel") {
      if (cycle && !cycle.canChangeOrCancel) {
        return NextResponse.json({ error: tooLateMessage(cycle) }, { status: 400 });
      }
      const updated = await stripe.subscriptions.update(subscription.id, {
        cancel_at_period_end: true,
      });
      await fulfillStripeSubscription(updated, user.id);
      const admin = createAdminClient();
      await admin.from("subscriptions").update({ pending_plan: null }).eq("id", row.id);
      return NextResponse.json({ ok: true, cancelAtPeriodEnd: true });
    }

    if (body.action === "resume") {
      const updated = await stripe.subscriptions.update(subscription.id, {
        cancel_at_period_end: false,
      });
      await fulfillStripeSubscription(updated, user.id);
      return NextResponse.json({ ok: true, cancelAtPeriodEnd: false });
    }

    if (body.action === "change") {
      if (body.plan !== "monthly" && body.plan !== "annual") {
        return NextResponse.json({ error: "変更先のプランが不正です" }, { status: 400 });
      }
      if (cycle && !cycle.canChangeOrCancel) {
        return NextResponse.json({ error: tooLateMessage(cycle) }, { status: 400 });
      }
      if (subscription.cancel_at_period_end) {
        return NextResponse.json(
          { error: "解約予定です。先に自動更新の再開をしてから変更してください。" },
          { status: 400 }
        );
      }
      await schedulePlanChangeAtPeriodEnd(subscription, body.plan);
      const admin = createAdminClient();
      await admin.from("subscriptions").update({ pending_plan: body.plan }).eq("id", row.id);
      return NextResponse.json({ ok: true, pendingPlan: body.plan });
    }

    return NextResponse.json({ error: "操作が不正です" }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "更新に失敗しました";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
