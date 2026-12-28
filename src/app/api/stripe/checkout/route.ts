import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getAnnualPriceId,
  getAppUrl,
  getMonthlyPriceId,
  getOpenCouponId,
  getSingleSessionPriceId,
  getStripe,
  checkoutPaymentMethodParams,
} from "@/lib/stripe";
import {
  isOpenSpecialEnabled,
  SINGLE_SESSION_PRICE_YEN,
  SUBSCRIPTION_ACCESS_STATUSES,
  subscriptionTrialEndUnix,
  viewerSeminarPrice,
} from "@/lib/pricing";
import { isVisibleToViewers } from "@/lib/academy-schedule";

type SubscriptionPlan = "monthly" | "annual" | "open";

function isSubscriptionPlan(value: unknown): value is SubscriptionPlan {
  return value === "monthly" || value === "annual" || value === "open";
}

async function getOrCreateCustomer(options: {
  userId: string;
  email: string | null;
  name: string | null;
  existingCustomerId: string | null;
}) {
  const stripe = getStripe();
  if (options.existingCustomerId) {
    return options.existingCustomerId;
  }

  const customer = await stripe.customers.create({
    email: options.email || undefined,
    name: options.name || undefined,
    metadata: { supabase_user_id: options.userId },
  });

  const admin = createAdminClient();
  await admin
    .from("profiles")
    .update({ stripe_customer_id: customer.id })
    .eq("id", options.userId);

  return customer.id;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  let body: { plan?: string; seminarId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, stripe_customer_id")
    .eq("id", user.id)
    .single();

  const appUrl = getAppUrl();
  const stripe = getStripe();
  const paymentMethodParams = await checkoutPaymentMethodParams();

  try {
    if (body.plan === "seminar") {
      if (!body.seminarId) {
        return NextResponse.json({ error: "研修が指定されていません" }, { status: 400 });
      }

      const { data: seminar } = await supabase
        .from("seminars")
        .select("id, title, price, is_published, is_approved, seminar_type, scheduled_at")
        .eq("id", body.seminarId)
        .single();

      if (!seminar || !isVisibleToViewers(seminar)) {
        return NextResponse.json({ error: "研修が見つかりません" }, { status: 404 });
      }
      if (viewerSeminarPrice(seminar.price) <= 0) {
        return NextResponse.json({ error: "この研修は決済不要です" }, { status: 400 });
      }

      const { data: existing } = await supabase
        .from("bookings")
        .select("id")
        .eq("user_id", user.id)
        .eq("seminar_id", seminar.id)
        .eq("status", "confirmed")
        .maybeSingle();
      if (existing) {
        return NextResponse.json({ error: "すでに予約済みです" }, { status: 400 });
      }

      const customerId = await getOrCreateCustomer({
        userId: user.id,
        email: profile?.email || user.email || null,
        name: profile?.full_name || null,
        existingCustomerId: profile?.stripe_customer_id || null,
      });

      const catalogPriceId = getSingleSessionPriceId();
      const useCatalogPrice =
        !!catalogPriceId && seminar.price === SINGLE_SESSION_PRICE_YEN;

      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        customer: customerId,
        client_reference_id: user.id,
        locale: "ja",
        ...paymentMethodParams,
        line_items: [
          useCatalogPrice
            ? { price: catalogPriceId, quantity: 1 }
            : {
                price_data: {
                  currency: "jpy",
                  product_data: { name: seminar.title },
                  unit_amount: seminar.price,
                },
                quantity: 1,
              },
        ],
        metadata: {
          user_id: user.id,
          seminar_id: seminar.id,
          type: "seminar",
        },
        success_url: `${appUrl}/seminars/${seminar.id}?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${appUrl}/seminars/${seminar.id}`,
      });

      return NextResponse.json({ url: session.url });
    }

    if (!isSubscriptionPlan(body.plan)) {
      return NextResponse.json({ error: "プランが不正です" }, { status: 400 });
    }

    if (body.plan === "open" && !isOpenSpecialEnabled()) {
      return NextResponse.json({ error: "OPEN特別価格の受付は終了しました" }, { status: 400 });
    }

    const { data: currentSub } = await supabase
      .from("subscriptions")
      .select("id")
      .eq("user_id", user.id)
      .in("status", [...SUBSCRIPTION_ACCESS_STATUSES])
      .limit(1)
      .maybeSingle();
    if (currentSub) {
      return NextResponse.json(
        { error: "すでにサブスク会員です。変更は「お支払い管理」から行えます。" },
        { status: 400 }
      );
    }

    const monthlyPriceId = getMonthlyPriceId();
    const annualPriceId = getAnnualPriceId();
    const openCouponId = getOpenCouponId();

    const priceId = body.plan === "monthly" ? monthlyPriceId : annualPriceId;
    if (!priceId) {
      return NextResponse.json(
        { error: "Stripe の料金プランがまだ設定されていません" },
        { status: 500 }
      );
    }
    if (body.plan === "open" && !openCouponId) {
      return NextResponse.json(
        { error: "OPEN特別価格のクーポンがまだ設定されていません" },
        { status: 500 }
      );
    }

    const customerId = await getOrCreateCustomer({
      userId: user.id,
      email: profile?.email || user.email || null,
      name: profile?.full_name || null,
      existingCustomerId: profile?.stripe_customer_id || null,
    });

    const trialEnd = subscriptionTrialEndUnix(body.plan);

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: user.id,
      locale: "ja",
      ...paymentMethodParams,
      line_items: [{ price: priceId, quantity: 1 }],
      discounts: body.plan === "open" && openCouponId ? [{ coupon: openCouponId }] : undefined,
      allow_promotion_codes: body.plan === "open" ? undefined : true,
      payment_method_collection: "always",
      subscription_data: {
        ...(trialEnd ? { trial_end: trialEnd } : {}),
        metadata: {
          user_id: user.id,
          plan: body.plan,
        },
      },
      metadata: {
        user_id: user.id,
        plan: body.plan,
        type: "subscription",
      },
      success_url: `${appUrl}/dashboard?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/pricing`,
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : "決済ページの作成に失敗しました";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
