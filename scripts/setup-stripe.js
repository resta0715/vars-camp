const Stripe = require("stripe");

const MONTHLY_YEN = 3300;
const ANNUAL_YEN = 33000;
const OPEN_OFF_YEN = 11000;
const PRODUCT_NAME = "V-Academy 講習参加 無制限";
const COUPON_ID = "OPEN_FIRST_YEAR";
const WEBHOOK_URL = "https://vars-camp.vercel.app/api/stripe/webhook";

async function main() {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY がありません。.env.local に入れてから再実行してください。");
  }

  const mode = key.includes("_test_") ? "test" : key.includes("_live_") ? "live" : "unknown";
  const stripe = new Stripe(key);
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://vars-camp.vercel.app").replace(/\/$/, "");

  let product = (await stripe.products.list({ limit: 100, active: true })).data.find(
    (p) => p.name === PRODUCT_NAME
  );
  if (!product) {
    product = await stripe.products.create({
      name: PRODUCT_NAME,
      description: "ライブ・オンデマンド講習の無制限参加",
    });
  }

  const prices = await stripe.prices.list({ product: product.id, limit: 100, active: true });
  let monthly = prices.data.find(
    (p) =>
      p.recurring?.interval === "month" &&
      p.currency === "jpy" &&
      p.unit_amount === MONTHLY_YEN
  );
  let annual = prices.data.find(
    (p) =>
      p.recurring?.interval === "year" &&
      p.currency === "jpy" &&
      p.unit_amount === ANNUAL_YEN
  );

  if (!monthly) {
    monthly = await stripe.prices.create({
      product: product.id,
      currency: "jpy",
      unit_amount: MONTHLY_YEN,
      recurring: { interval: "month" },
      tax_behavior: "inclusive",
      nickname: "月額 3,300円",
    });
  }
  if (!annual) {
    annual = await stripe.prices.create({
      product: product.id,
      currency: "jpy",
      unit_amount: ANNUAL_YEN,
      recurring: { interval: "year" },
      tax_behavior: "inclusive",
      nickname: "年額 33,000円",
    });
  }

  let coupon;
  try {
    coupon = await stripe.coupons.retrieve(COUPON_ID);
  } catch {
    coupon = await stripe.coupons.create({
      id: COUPON_ID,
      name: "OPEN特別価格（初年度）",
      amount_off: OPEN_OFF_YEN,
      currency: "jpy",
      duration: "once",
      applies_to: { products: [product.id] },
    });
  }

  const endpoints = await stripe.webhookEndpoints.list({ limit: 100 });
  let webhook = endpoints.data.find((e) => e.url === WEBHOOK_URL);
  let webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || "(既存。ダッシュボードの署名シークレットを使う)";
  if (!webhook) {
    webhook = await stripe.webhookEndpoints.create({
      url: WEBHOOK_URL,
      description: "V-Academy",
      enabled_events: [
        "checkout.session.completed",
        "customer.subscription.updated",
        "customer.subscription.deleted",
      ],
    });
    webhookSecret = webhook.secret || webhookSecret;
  }

  await stripe.billingPortal.configurations.create({
    business_profile: {
      headline: "Vアカデミー カード・請求",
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

  console.log("");
  console.log(`mode: ${mode}`);
  console.log("----- .env に入れる値 -----");
  console.log(`STRIPE_MONTHLY_PRICE_ID=${monthly.id}`);
  console.log(`STRIPE_ANNUAL_PRICE_ID=${annual.id}`);
  console.log(`STRIPE_OPEN_COUPON_ID=${coupon.id}`);
  console.log(`STRIPE_WEBHOOK_SECRET=${webhookSecret}`);
  console.log("--------------------------");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
