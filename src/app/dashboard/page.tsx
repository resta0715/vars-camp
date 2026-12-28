import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Calendar, Clock, Video, MapPin, Play, BookOpen, Settings,
  ArrowRight, Sparkles, TrendingUp, CreditCard,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RoleSwitcher } from "@/components/admin/role-switcher";
import { ManageBillingButton } from "@/components/pricing/manage-billing-button";
import { SubscriptionManagePanel } from "@/components/pricing/subscription-manage-panel";
import { pageTitle } from "@/lib/brand";
import { canSwitchRole } from "@/lib/admin-access";
import { MONTHLY_PRICE_YEN, OPEN_ANNUAL_PRICE_YEN, SUBSCRIPTION_ACCESS_STATUSES, formatYen, viewerSeminarPrice } from "@/lib/pricing";
import {
  formatJst,
  isUpcomingOrLiveSeminar,
  isVisibleToViewers,
  viewerSeminarLookbackIso,
} from "@/lib/academy-schedule";
import { buildSubscriptionCycle, formatYmdJa } from "@/lib/subscription-cycle";
import { inferPlanFromPrice } from "@/lib/stripe-plan-change";
import { findInstructorLoginTarget } from "@/lib/adopt-instructor-login";
import { needsSalonProfile, syncViewerAuthProfile } from "@/lib/sync-line-user";
import { LineConnectBanner } from "@/components/line/line-connect-banner";
import { seminarVisibleForMajors, uniqueSlugs } from "@/lib/seminar-taxonomy";
import { CategoryBadges } from "@/components/seminars/category-badges";
import { INSTRUCTOR_LINE_CONNECT_PATH, lineConnectHref } from "@/lib/line-connect";
import {
  fulfillCheckoutSessionForUser,
  fulfillCustomerSubscriptionsForUser,
} from "@/lib/stripe-fulfill";

export const metadata = {
  title: pageTitle("マイページ"),
};

const typeLabels: Record<string, { label: string; variant: "realtime" | "ondemand" | "inperson" }> = {
  realtime: { label: "ライブ", variant: "realtime" },
  ondemand: { label: "オンデマンド", variant: "ondemand" },
  in_person: { label: "会場", variant: "inperson" },
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string; session_id?: string }>;
}) {
  const { checkout, session_id } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/salon");

  const profileSelect =
    "id, role, full_name, avatar_url, email, salon_name, phone, stripe_customer_id, line_user_id, major_slugs";
  const profileSelectLegacy =
    "id, role, full_name, avatar_url, email, salon_name, phone, stripe_customer_id, line_user_id";

  let fulfilledProfile: {
    id: string;
    role: string;
    full_name: string | null;
    avatar_url: string | null;
    email: string | null;
    salon_name: string | null;
    phone: string | null;
    stripe_customer_id: string | null;
    line_user_id: string | null;
    major_slugs?: string[] | null;
  } | null = null;
  if (checkout === "success") {
    const { data: pre } = await supabase
      .from("profiles")
      .select(profileSelect)
      .eq("id", user.id)
      .single();
    if (!pre) redirect("/auth/salon");
    if (needsSalonProfile(pre)) {
      redirect("/auth/salon/complete?redirect=/dashboard");
    }
    try {
      if (session_id) {
        await fulfillCheckoutSessionForUser(session_id, user.id);
      } else if (pre.stripe_customer_id) {
        await fulfillCustomerSubscriptionsForUser(pre.stripe_customer_id, user.id);
      }
    } catch (error) {
      console.error("[stripe sync]", error);
    }
    const { data: refreshed } = await supabase
      .from("profiles")
      .select(profileSelect)
      .eq("id", user.id)
      .single();
    fulfilledProfile = refreshed ?? pre;
  }

  const ownBookingSelect = `
        id, created_at, status, proxy_user_id,
        proxy:profiles!bookings_proxy_user_id_fkey(full_name),
        seminar:seminars!bookings_seminar_id_fkey(
          id, title, seminar_type, scheduled_at, duration_minutes, location, price,
          instructor:profiles!seminars_instructor_id_fkey(full_name, avatar_url),
          category:categories!seminars_category_id_fkey(name, color)
        )
      `;
  const plainBookingSelect = `
        id, created_at, status,
        seminar:seminars!bookings_seminar_id_fkey(
          id, title, seminar_type, scheduled_at, duration_minutes, location, price,
          instructor:profiles!seminars_instructor_id_fkey(full_name, avatar_url),
          category:categories!seminars_category_id_fkey(name, color)
        )
      `;

  const [
    profileResult,
    { data: subscription },
    ownBookingResult,
    { data: recommendedSeminars },
    { data: ondemandSeminars },
    { data: proxyAssignmentRows },
  ] = await Promise.all([
    fulfilledProfile
      ? Promise.resolve({ data: fulfilledProfile })
      : supabase
          .from("profiles")
          .select(profileSelect)
          .eq("id", user.id)
          .single()
          .then(async (result) => {
            if (!result.error) return result;
            return supabase.from("profiles").select(profileSelectLegacy).eq("id", user.id).single();
          }),
    supabase
      .from("subscriptions")
      .select(
        "id, status, plan, stripe_price_id, current_period_end, cancel_at_period_end, pending_plan"
      )
      .eq("user_id", user.id)
      .in("status", [...SUBSCRIPTION_ACCESS_STATUSES])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("bookings")
      .select(ownBookingSelect)
      .eq("user_id", user.id)
      .eq("status", "confirmed")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("seminars")
      .select(`
        id, title, seminar_type, scheduled_at, duration_minutes, price, is_published, is_approved,
        major_slugs, minor_slugs, category_other_text,
        instructor:profiles!seminars_instructor_id_fkey(full_name, avatar_url),
        category:categories!seminars_category_id_fkey(name, color)
      `)
      .eq("is_published", true)
      .eq("is_approved", true)
      .gte("scheduled_at", viewerSeminarLookbackIso())
      .order("scheduled_at", { ascending: true })
      .limit(12),
    supabase
      .from("seminars")
      .select(`
        id, title, seminar_type, scheduled_at, duration_minutes, price, is_published, is_approved,
        major_slugs, minor_slugs, category_other_text,
        category:categories!seminars_category_id_fkey(name, color)
      `)
      .eq("is_published", true)
      .eq("seminar_type", "ondemand")
      .limit(3),
    supabase
      .from("bookings")
      .select(plainBookingSelect)
      .eq("proxy_user_id", user.id)
      .eq("status", "confirmed")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  let upcomingBookings: any[] | null = (ownBookingResult.data as any[] | null) ?? null;
  if (ownBookingResult.error) {
    const fallback = await supabase
      .from("bookings")
      .select(plainBookingSelect)
      .eq("user_id", user.id)
      .eq("status", "confirmed")
      .order("created_at", { ascending: false })
      .limit(5);
    upcomingBookings = (fallback.data as any[] | null) ?? null;
  }

  const profile = profileResult.data;
  if (!profile) redirect("/auth/salon");
  if (profile.role === "instructor") redirect("/instructor");
  if (profile.role !== "admin") {
    const instructorTarget = await findInstructorLoginTarget(user.id, user);
    if (instructorTarget) {
      redirect("/api/auth/adopt-instructor?redirect=/instructor");
    }
  }
  if (!fulfilledProfile && needsSalonProfile(profile)) {
    redirect("/auth/salon/complete?redirect=/dashboard");
  }
  if (!profile.line_user_id) {
    void syncViewerAuthProfile(user).catch((error) => {
      console.error("[line sync]", error);
    });
  }

  const proxyAssignments = (proxyAssignmentRows as any[] | null) ?? null;

  const personMajors = uniqueSlugs(
    "major_slugs" in profile ? profile.major_slugs : []
  );
  const visibleRecommended = (recommendedSeminars || [])
    .filter(
      (s) =>
        isVisibleToViewers(s) &&
        isUpcomingOrLiveSeminar(s) &&
        seminarVisibleForMajors(s, personMajors)
    )
    .slice(0, 4);
  const visibleOndemand = (ondemandSeminars || [])
    .filter((s) => isVisibleToViewers(s) && seminarVisibleForMajors(s, personMajors))
    .slice(0, 3);
  const attendance = [
    ...(upcomingBookings || []).map((booking) => ({ ...booking, asProxy: false })),
    ...(proxyAssignments || []).map((booking) => ({ ...booking, asProxy: true })),
  ];

  const isSubscriber = profile.role === "subscriber" || !!subscription;
  const isDevUser = canSwitchRole(profile.email || user.email);
  const greeting = new Date().getHours() < 12 ? "おはようございます" : new Date().getHours() < 18 ? "こんにちは" : "こんばんは";
  const cycle = subscription
    ? buildSubscriptionCycle({
        plan: inferPlanFromPrice(subscription.stripe_price_id, subscription.plan),
        status: subscription.status,
        currentPeriodEnd: subscription.current_period_end,
      })
    : null;
  const annualLike = cycle?.plan === "annual" || cycle?.plan === "open";

  return (
    <div className="flex flex-1 flex-col">

      {isDevUser && (
        <div className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6 lg:px-8">
          <RoleSwitcher currentRole={profile.role} userId={profile.id} />
        </div>
      )}

      <main className="flex-1 bg-gray-50">
        {/* Hero Banner */}
        <div className="gradient-hero">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-brand-200 text-sm">{greeting}</p>
                <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
                  {profile.full_name || "ゲスト"}さん
                </h1>
                <p className="mt-1 text-brand-200 text-sm">
                  {profile.salon_name || ""}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className={`rounded-xl px-4 py-2 ${isSubscriber ? "bg-white/20" : "bg-white/10"}`}>
                  <p className="text-xs text-brand-200">現在のプラン</p>
                  <p className="text-sm font-bold text-white">
                    {isSubscriber ? "サブスク会員" : "無料会員"}
                  </p>
                  {cycle && (
                    <p className="mt-0.5 text-[10px] text-brand-100">
                      {subscription?.status === "trialing" ? "無料期間のあと、" : ""}
                      満期 {formatYmdJa(cycle.lastYmd)}
                      {annualLike ? ` / 変更・解約は ${formatYmdJa(cycle.deadlineYmd)} まで` : ""}
                    </p>
                  )}
                </div>
                {!isSubscriber && (
                  <Link href="/pricing">
                    <Button size="sm" className="bg-white text-brand-700 hover:bg-brand-50">
                      <CreditCard className="mr-1.5 h-3.5 w-3.5" />
                      アップグレード
                    </Button>
                  </Link>
                )}
                {isSubscriber && !cycle && profile.stripe_customer_id && <ManageBillingButton />}
              </div>
            </div>
            {isSubscriber && cycle && (
              <div className="mt-4">
                <p className="text-xs text-brand-100">
                  {annualLike
                    ? `OPEN特別・年払いは自動更新です。プラン変更・解約は満期の前月（${formatYmdJa(cycle.deadlineYmd)}）まで。満期の2ヶ月前にLINEでお知らせします。`
                    : `会費は自動更新です。解約しても ${formatYmdJa(cycle.lastYmd)} までは会員の権利が続きます。`}
                </p>
                <div className="mt-3">
                  <SubscriptionManagePanel
                    cycle={cycle}
                    cancelAtPeriodEnd={!!subscription?.cancel_at_period_end}
                    pendingPlan={subscription?.pending_plan ?? null}
                    hasLine={!!profile.line_user_id}
                    hasCustomer={!!profile.stripe_customer_id}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {checkout === "success" && (
            <div className="mb-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
              お支払いありがとうございました。サブスク会員の特典がすぐに使えます。
            </div>
          )}
          {profile.role !== "admin" && (
            <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-950">
              <p className="font-semibold">講師の方へ</p>
              <p className="mt-1 leading-relaxed">
                いまは視聴者の会員としてログインしています。講師パネルや研修の予約は、公式LINEが結びついた LINE ログイン、または申請時のメールの Google から入れます。名前だけでは切り替えません。
              </p>
              <Link
                href="/auth/instructor-recovery?redirect=/instructor"
                className="mt-3 inline-flex font-medium text-brand-700 underline"
              >
                講師パネルへの入り方
              </Link>
            </div>
          )}
          {!profile.line_user_id && (
            <div className="mb-6">
              <LineConnectBanner
                href={
                  profile.role === "instructor" || profile.role === "admin"
                    ? INSTRUCTOR_LINE_CONNECT_PATH
                    : lineConnectHref("/dashboard")
                }
                isInstructor={profile.role === "instructor" || profile.role === "admin"}
              />
            </div>
          )}
          {/* Quick Actions */}
          <div className="mb-8 grid gap-3 sm:grid-cols-4">
            <Link href="/schedule" className="group">
              <Card className="h-full hover:shadow-md hover:border-brand-200 transition-all">
                <CardContent className="flex items-center gap-3 py-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-100 group-hover:bg-brand-200 transition-colors">
                    <Calendar className="h-5 w-5 text-brand-600" />
                  </div>
                  <span className="text-sm font-medium text-gray-700">スケジュール</span>
                </CardContent>
              </Card>
            </Link>
            <Link href="/seminars" className="group">
              <Card className="h-full hover:shadow-md hover:border-brand-200 transition-all">
                <CardContent className="flex items-center gap-3 py-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100 group-hover:bg-green-200 transition-colors">
                    <BookOpen className="h-5 w-5 text-green-600" />
                  </div>
                  <span className="text-sm font-medium text-gray-700">研修を探す</span>
                </CardContent>
              </Card>
            </Link>
            <Link href="/seminars?type=ondemand" className="group">
              <Card className="h-full hover:shadow-md hover:border-brand-200 transition-all">
                <CardContent className="flex items-center gap-3 py-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 group-hover:bg-blue-200 transition-colors">
                    <Play className="h-5 w-5 text-blue-600" />
                  </div>
                  <span className="text-sm font-medium text-gray-700">オンデマンド</span>
                </CardContent>
              </Card>
            </Link>
            <Link href="/dashboard/settings" className="group">
              <Card className="h-full hover:shadow-md hover:border-brand-200 transition-all">
                <CardContent className="flex items-center gap-3 py-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100 group-hover:bg-gray-200 transition-colors">
                    <Settings className="h-5 w-5 text-gray-600" />
                  </div>
                  <span className="text-sm font-medium text-gray-700">プロフィール設定</span>
                </CardContent>
              </Card>
            </Link>
          </div>

          <div className="grid gap-8 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-8">
              {/* Upcoming Bookings */}
              <section>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-brand-500" />
                    予約中の研修
                  </h2>
                </div>
                {attendance.length === 0 ? (
                  <Card className="border-dashed">
                    <CardContent className="py-10 text-center">
                      <Calendar className="mx-auto h-10 w-10 text-gray-300" />
                      <p className="mt-3 text-sm text-gray-500">予約中の研修はありません</p>
                      <Link href="/schedule" className="mt-4 inline-block">
                        <Button variant="outline" size="sm">
                          スケジュールを見る
                          <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-3">
                    {attendance.map((booking) => {
                      const seminar = booking.seminar as any;
                      if (!seminar) return null;
                      return (
                        <Link key={booking.id} href={`/seminars/${seminar.id}`}>
                          <Card className="hover:shadow-md transition-all hover:border-brand-200">
                            <CardContent className="flex items-center gap-4 py-4">
                              <div
                                className="flex h-14 w-14 flex-shrink-0 flex-col items-center justify-center rounded-xl text-white text-xs font-bold"
                                style={{ backgroundColor: seminar.category?.color || "#9333ea" }}
                              >
                                {seminar.scheduled_at && (
                                  <>
                                    <span className="text-sm">{formatJst(seminar.scheduled_at, "M/d")}</span>
                                    <span className="text-[10px] opacity-80">{formatJst(seminar.scheduled_at, "E")}</span>
                                  </>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <h3 className="font-semibold text-gray-900 truncate">{seminar.title}</h3>
                                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-gray-500">
                                  <span className="flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    {seminar.scheduled_at && formatJst(seminar.scheduled_at, "HH:mm")}
                                    〜 {seminar.duration_minutes}分
                                  </span>
                                  {seminar.seminar_type === "realtime" && (
                                    <span className="flex items-center gap-1"><Video className="h-3 w-3" />Zoom</span>
                                  )}
                                  {seminar.seminar_type === "in_person" && seminar.location && (
                                    <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{seminar.location}</span>
                                  )}
                                  {(() => {
                                    const proxyRecord = Array.isArray(booking.proxy)
                                      ? booking.proxy[0]
                                      : booking.proxy;
                                    return proxyRecord?.full_name ? (
                                      <span>代理: {proxyRecord.full_name}</span>
                                    ) : null;
                                  })()}
                                </div>
                              </div>
                              <Badge variant="realtime">{booking.asProxy ? "代理出席" : "予約済み"}</Badge>
                            </CardContent>
                          </Card>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Recommended Seminars */}
              <section>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-orange-500" />
                    おすすめの研修
                  </h2>
                  <Link href="/seminars" className="text-sm text-brand-600 hover:underline flex items-center gap-1">
                    すべて見る <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {(visibleRecommended || []).map((s) => {
                    const typeInfo = typeLabels[s.seminar_type];
                    const cat = s.category as any;
                    const inst = s.instructor as any;
                    return (
                      <Link key={s.id} href={`/seminars/${s.id}`}>
                        <Card className="h-full hover:shadow-md transition-all hover:border-brand-200">
                          <CardContent className="p-5">
                            <div className="flex items-center justify-between mb-2">
                              <Badge variant={typeInfo?.variant}>{typeInfo?.label}</Badge>
                              {viewerSeminarPrice(s.price) === 0 ? (
                                <Badge variant="secondary">無料</Badge>
                              ) : isSubscriber ? (
                                <Badge className="bg-brand-100 text-brand-700 border-0">会員無料</Badge>
                              ) : (
                                <span className="text-xs font-semibold text-gray-600">¥{viewerSeminarPrice(s.price).toLocaleString()}</span>
                              )}
                            </div>
                            <div className="mb-2">
                              <CategoryBadges seminar={s} fallbackName={cat?.name} fallbackColor={cat?.color} />
                            </div>
                            <h3 className="font-semibold text-gray-900 text-sm line-clamp-2">{s.title}</h3>
                            <div className="mt-2 space-y-1">
                              {s.scheduled_at && (
                                <p className="text-xs text-gray-500 flex items-center gap-1">
                                  <Calendar className="h-3 w-3" />
                                  {formatJst(s.scheduled_at, "M/d（E）HH:mm")}
                                </p>
                              )}
                              {inst?.full_name && (
                                <p className="text-xs text-gray-400">講師: {inst.full_name}</p>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      </Link>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* On-demand */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Play className="h-4 w-4 text-blue-500" />
                    オンデマンド動画
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {!visibleOndemand || visibleOndemand.length === 0 ? (
                    <p className="text-sm text-gray-400">動画はまだありません</p>
                  ) : (
                    <div className="space-y-3">
                      {visibleOndemand.map((s) => {
                        const cat = s.category as any;
                        return (
                          <Link key={s.id} href={`/seminars/${s.id}`} className="block group">
                            <div className="flex items-start gap-3 rounded-lg p-2 -mx-2 hover:bg-gray-50 transition-colors">
                              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-blue-100">
                                <Play className="h-4 w-4 text-blue-600" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-gray-900 line-clamp-2 group-hover:text-brand-600">
                                  {s.title}
                                </p>
                                {cat && <p className="text-[10px] text-gray-400 mt-0.5">{cat.name}</p>}
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Subscription CTA (for free users) */}
              {!isSubscriber && (
                <Card className="border-brand-200 bg-gradient-to-br from-brand-50 to-white">
                  <CardContent className="pt-6">
                    <TrendingUp className="h-8 w-8 text-brand-500 mb-3" />
                    <h3 className="font-bold text-gray-900">サブスク会員になる</h3>
                    <p className="mt-1 text-xs text-gray-500 leading-relaxed">
                      月額{formatYen(MONTHLY_PRICE_YEN)}。2027年2月までは無料、3月から課金。初年度は年額{formatYen(OPEN_ANNUAL_PRICE_YEN)}のOPEN特別（2027年3月〜2月末）もあります。
                    </p>
                    <Link href="/pricing" className="mt-4 block">
                      <Button size="sm" className="w-full">
                        詳しく見る
                        <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </main>

    </div>
  );
}
