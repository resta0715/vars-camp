import Stripe from "stripe";

let stripeClient: Stripe | null = null;

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY が設定されていません");
  }
  if (!stripeClient) {
    stripeClient = new Stripe(key, { typescript: true });
  }
  return stripeClient;
}

export function getAppUrl(): string {
  const url = process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  return url.replace(/\/$/, "");
}

export function getMonthlyPriceId(): string | null {
  return process.env.STRIPE_MONTHLY_PRICE_ID?.trim() || null;
}

export function getAnnualPriceId(): string | null {
  return process.env.STRIPE_ANNUAL_PRICE_ID?.trim() || null;
}

export function getOpenCouponId(): string | null {
  return process.env.STRIPE_OPEN_COUPON_ID?.trim() || null;
}

export function getSingleSessionPriceId(): string | null {
  return process.env.STRIPE_SINGLE_SESSION_PRICE_ID?.trim() || null;
}

let cachedCardPmcId: string | null | undefined;

const CARD_PMC_NAME = "V-Academy card";

/**
 * Stripe Link の本人確認画面を出さず、カード入力へ進める。
 * 決済ページの「Link を使用せずに支払う」は Stripe 側の文言で大きくできない。
 */
export async function checkoutPaymentMethodParams(): Promise<
  | { payment_method_configuration: string }
  | { payment_method_types: Stripe.Checkout.SessionCreateParams.PaymentMethodType[] }
> {
  const envId = process.env.STRIPE_PAYMENT_METHOD_CONFIGURATION_ID?.trim();
  if (envId) return { payment_method_configuration: envId };
  if (cachedCardPmcId) return { payment_method_configuration: cachedCardPmcId };

  const stripe = getStripe();
  try {
    const listed = await stripe.paymentMethodConfigurations.list({ limit: 100 });
    const found = listed.data.find((item) => item.active && item.name === CARD_PMC_NAME);
    if (found) {
      cachedCardPmcId = found.id;
      return { payment_method_configuration: found.id };
    }

    const created = await stripe.paymentMethodConfigurations.create({
      name: CARD_PMC_NAME,
      card: { display_preference: { preference: "on" } },
      apple_pay: { display_preference: { preference: "on" } },
      google_pay: { display_preference: { preference: "on" } },
      link: { display_preference: { preference: "off" } },
    });
    cachedCardPmcId = created.id;
    return { payment_method_configuration: created.id };
  } catch {
    return { payment_method_types: ["card"] };
  }
}

const PORTAL_HEADLINE = "Vアカデミー カード・請求";
let cachedPortalConfigId: string | null | undefined;

/** カード変更と請求履歴のみ。解約・プラン変更はアプリ側で前月締切を見る */
export async function getBillingPortalConfigurationId(): Promise<string | null> {
  const envId = process.env.STRIPE_PORTAL_CONFIGURATION_ID?.trim();
  if (envId) return envId;
  if (cachedPortalConfigId) return cachedPortalConfigId;

  const stripe = getStripe();
  const appUrl = getAppUrl();

  try {
    const listed = await stripe.billingPortal.configurations.list({ limit: 20, active: true });
    const found = listed.data.find(
      (item) =>
        item.business_profile?.headline === PORTAL_HEADLINE &&
        item.features?.subscription_cancel?.enabled === false
    );
    if (found) {
      cachedPortalConfigId = found.id;
      return found.id;
    }
  } catch {
    // list が取れなくても作成する
  }

  const created = await stripe.billingPortal.configurations.create({
    business_profile: {
      headline: PORTAL_HEADLINE,
      privacy_policy_url: `${appUrl}/privacy`,
      terms_of_service_url: `${appUrl}/terms`,
    },
    features: {
      customer_update: {
        enabled: true,
        allowed_updates: ["email", "address", "name"],
      },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: false },
    },
  });
  cachedPortalConfigId = created.id;
  return created.id;
}
