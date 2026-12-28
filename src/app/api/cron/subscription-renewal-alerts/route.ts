import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { SUBSCRIPTION_ACCESS_STATUSES } from "@/lib/pricing";
import {
  buildSubscriptionCycle,
  formatYmdJa,
  isAnnualAutoRenewPlan,
} from "@/lib/subscription-cycle";
import { annualRenewalAlertText, pushLineText } from "@/lib/line";
import { toJstYmd } from "@/lib/academy-schedule";
import { inferPlanFromPrice } from "@/lib/stripe-plan-change";

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("authorization");
  return header === `Bearer ${secret}`;
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const today = toJstYmd(new Date());
  const { data: rows, error } = await admin
    .from("subscriptions")
    .select("id, user_id, plan, stripe_price_id, status, current_period_end, cancel_at_period_end, renewal_alert_for")
    .in("status", [...SUBSCRIPTION_ACCESS_STATUSES])
    .eq("cancel_at_period_end", false);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const userIds = Array.from(new Set((rows ?? []).map((row) => row.user_id)));
  const { data: profiles } = userIds.length
    ? await admin.from("profiles").select("id, full_name, line_user_id").in("id", userIds)
    : { data: [] };
  const profileById = new Map((profiles ?? []).map((item) => [item.id, item]));

  let sentLine = 0;
  let sentInApp = 0;
  let skipped = 0;
  const failures: string[] = [];

  for (const row of rows ?? []) {
    const plan = inferPlanFromPrice(row.stripe_price_id, row.plan);
    if (!isAnnualAutoRenewPlan(plan)) {
      skipped += 1;
      continue;
    }
    const cycle = buildSubscriptionCycle({
      plan,
      status: row.status,
      currentPeriodEnd: row.current_period_end,
    });
    if (!cycle) {
      skipped += 1;
      continue;
    }
    if (today < cycle.alertYmd || today > cycle.deadlineYmd) {
      skipped += 1;
      continue;
    }

    const profile = profileById.get(row.user_id);
    const { data: already } = await admin
      .from("subscription_alerts")
      .select("channel")
      .eq("subscription_id", row.id)
      .eq("maturity_date", cycle.lastYmd);

    const sentChannels = new Set((already ?? []).map((item) => item.channel));
    const lastJa = formatYmdJa(cycle.lastYmd);
    const deadlineJa = formatYmdJa(cycle.deadlineYmd);
    const title = `年会費の更新案内（満期 ${lastJa}）`;
    const body =
      `登録日から起算した満期は ${lastJa} です。年払いは自動更新されます。` +
      `プラン変更・解約は ${deadlineJa} までです。`;

    if (!sentChannels.has("in_app")) {
      const { error: notifyError } = await admin.from("notifications").insert({
        user_id: row.user_id,
        title,
        body,
        link: "/dashboard",
      });
      if (notifyError) {
        failures.push(`in_app ${row.id}: ${notifyError.message}`);
      } else {
        await admin.from("subscription_alerts").insert({
          subscription_id: row.id,
          maturity_date: cycle.lastYmd,
          channel: "in_app",
        });
        sentInApp += 1;
      }
    }

    const lineUserId = profile?.line_user_id as string | null | undefined;
    if (lineUserId && !sentChannels.has("line")) {
      const pushed = await pushLineText(
        lineUserId,
        annualRenewalAlertText({
          name: profile?.full_name,
          lastYmdJa: lastJa,
          deadlineYmdJa: deadlineJa,
        })
      );
      if (!pushed.ok) {
        failures.push(`line ${row.id}: ${pushed.error}`);
      } else {
        await admin.from("subscription_alerts").insert({
          subscription_id: row.id,
          maturity_date: cycle.lastYmd,
          channel: "line",
        });
        sentLine += 1;
      }
    }

    await admin
      .from("subscriptions")
      .update({ renewal_alert_for: cycle.lastYmd })
      .eq("id", row.id);
  }

  return NextResponse.json({
    ok: true,
    today,
    sentLine,
    sentInApp,
    skipped,
    failures,
  });
}
