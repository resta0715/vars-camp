import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Calendar, Clock, MapPin, Video, Users, Tag,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookingButton } from "@/components/seminars/booking-button";
import { ProxyAttendance } from "@/components/seminars/proxy-attendance";
import { ZoomMeeting } from "@/components/seminars/zoom-meeting";
import { VideoPlayer } from "@/components/seminars/video-player";
import { InstructorPublicCard } from "@/components/instructors/instructor-public-card";
import { CategoryBadges } from "@/components/seminars/category-badges";
import { SUBSCRIPTION_ACCESS_STATUSES, viewerSeminarPrice } from "@/lib/pricing";
import { canAccessAdmin, isViewerRole } from "@/lib/admin-access";
import { formatJst, isVisibleToViewers } from "@/lib/academy-schedule";
import { fulfillCheckoutSessionForUser } from "@/lib/stripe-fulfill";
import {
  fetchApprovedApplicationsByEmailSafe,
  mergePublicInstructor,
} from "@/lib/instructor-profile-view";

const typeLabels: Record<string, { label: string; variant: "realtime" | "ondemand" | "inperson" }> = {
  realtime: { label: "ライブ研修", variant: "realtime" },
  ondemand: { label: "オンデマンド", variant: "ondemand" },
  in_person: { label: "会場開催", variant: "inperson" },
};

export default async function SeminarDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ checkout?: string; session_id?: string }>;
}) {
  const { id } = await params;
  const { checkout, session_id } = await searchParams;
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user ?? null;

  if (user && checkout === "success" && session_id) {
    try {
      await fulfillCheckoutSessionForUser(session_id, user.id);
    } catch (error) {
      console.error("[stripe sync]", error);
    }
  }

  const [
    profileResult,
    seminarResult,
    bookingCountResult,
    userBookingResult,
    proxyAttendResult,
    subResult,
  ] = await Promise.all([
    user
      ? supabase.from("profiles").select("*").eq("id", user.id).single()
      : Promise.resolve({ data: null }),
    supabase
      .from("seminars")
      .select(`
      *,
      instructor:profiles!seminars_instructor_id_fkey(id, full_name, email, avatar_url, bio, salon_name, salon_location, industries, industry_links, website_urls, strengths, training_topics, work_description, is_public, name_public),
      category:categories!seminars_category_id_fkey(id, name, slug, color)
    `)
      .eq("id", id)
      .single(),
    supabase
      .from("bookings")
      .select("*", { count: "exact", head: true })
      .eq("seminar_id", id)
      .eq("status", "confirmed"),
    user
      ? supabase
          .from("bookings")
          .select("*")
          .eq("seminar_id", id)
          .eq("user_id", user.id)
          .eq("status", "confirmed")
          .maybeSingle()
      : Promise.resolve({ data: null }),
    user
      ? supabase
          .from("bookings")
          .select("id")
          .eq("seminar_id", id)
          .eq("proxy_user_id", user.id)
          .eq("status", "confirmed")
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    user
      ? supabase
          .from("subscriptions")
          .select("id")
          .eq("user_id", user.id)
          .in("status", [...SUBSCRIPTION_ACCESS_STATUSES])
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const profile = profileResult.data;
  const seminar = seminarResult.data;
  if (!seminar) notFound();

  const viewerMode = isViewerRole(profile?.role);
  const isOwner = !!user && seminar.instructor_id === user.id && !viewerMode;
  const isAdmin = canAccessAdmin(profile?.role, user?.email) && !viewerMode;
  const isInstructorGuest = profile?.role === "instructor" && !isOwner && !isAdmin;
  if (!isOwner && !isAdmin && !isVisibleToViewers(seminar)) {
    notFound();
  }

  const bookingCount = bookingCountResult.count;
  const userBooking = userBookingResult.data as { proxy_user_id?: string | null } | null;
  const proxyUserId = userBooking?.proxy_user_id ?? null;
  let proxyName: string | null = null;
  if (proxyUserId) {
    const { data: proxyProfile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", proxyUserId)
      .maybeSingle();
    proxyName = proxyProfile?.full_name || "会員";
  }

  const isProxyAttendee = !proxyAttendResult.error && !!proxyAttendResult.data;
  const blockedByProxy = !!userBooking && !!proxyUserId && proxyUserId !== user?.id;
  const proxyLocked = seminar.scheduled_at
    ? new Date(seminar.scheduled_at).getTime() <= Date.now()
    : false;
  const isSubscriber = !!subResult.data || profile?.role === "subscriber";

  const typeInfo = typeLabels[seminar.seminar_type];
  const rawInstructor = seminar.instructor as {
    id: string;
    full_name?: string | null;
    email?: string | null;
    avatar_url?: string | null;
    bio?: string | null;
    salon_name?: string | null;
    salon_location?: string | null;
    industries?: string[] | null;
    industry_links?: { name: string; url: string }[] | null;
    website_urls?: string[] | null;
    strengths?: string | null;
    training_topics?: string | null;
    work_description?: string | null;
    is_public?: boolean | null;
    name_public?: boolean | null;
  } | null;
  const instructorApplications = rawInstructor?.email
    ? await fetchApprovedApplicationsByEmailSafe([rawInstructor.email])
    : new Map();
  const instructor = rawInstructor
    ? mergePublicInstructor(
        rawInstructor,
        rawInstructor.email
          ? instructorApplications.get(rawInstructor.email.toLowerCase())
          : undefined
      )
    : null;
  const category = seminar.category as any;
  const isFull = seminar.capacity ? (bookingCount || 0) >= seminar.capacity : false;
  const displayPrice = viewerSeminarPrice(seminar.price);

  return (
    <div className="flex flex-1 flex-col">

      <main className="flex-1">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
          <Link
            href="/schedule"
            className="mb-6 inline-flex items-center text-sm text-gray-500 hover:text-gray-700"
          >
            <ArrowLeft className="mr-1 h-4 w-4" />
            スケジュールに戻る
          </Link>

          {checkout === "success" && (
            <div className="mb-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
              お支払いありがとうございました。この研修に参加できます。
            </div>
          )}

          {/* Video Player for on-demand */}
          <VideoPlayer
            recordingUrl={seminar.recording_url}
            hasAccess={
              isOwner ||
              isAdmin ||
              isSubscriber ||
              (!!userBooking && !blockedByProxy) ||
              isProxyAttendee ||
              displayPrice === 0
            }
            seminarType={seminar.seminar_type}
          />

          <div className="grid gap-8 lg:grid-cols-3 mt-6">
            {/* Main Content */}
            <div className="lg:col-span-2">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <Badge variant={typeInfo?.variant}>{typeInfo?.label}</Badge>
                <CategoryBadges seminar={seminar} fallbackName={category?.name} fallbackColor={category?.color} />
                {seminar.tags?.map((tag: string) => (
                  <Badge key={tag} variant="secondary">
                    <Tag className="mr-1 h-3 w-3" />
                    {tag}
                  </Badge>
                ))}
              </div>

              <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
                {seminar.title}
              </h1>

              {/* Meta Info */}
              <div className="mt-4 flex flex-wrap gap-4 text-sm text-gray-500">
                {seminar.scheduled_at && (
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-4 w-4" />
                    {formatJst(seminar.scheduled_at, "yyyy年M月d日（E）")}
                  </div>
                )}
                {seminar.scheduled_at && (
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4" />
                    {formatJst(seminar.scheduled_at, "HH:mm")}〜（{seminar.duration_minutes}分）
                  </div>
                )}
                {seminar.seminar_type === "realtime" && (
                  <div className="flex items-center gap-1.5">
                    <Video className="h-4 w-4" />
                    Zoom開催
                  </div>
                )}
                {seminar.seminar_type === "in_person" && seminar.location && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-4 w-4" />
                    {seminar.location}
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <Users className="h-4 w-4" />
                  {bookingCount || 0}名 参加予定
                  {seminar.capacity && ` / 定員${seminar.capacity}名`}
                </div>
              </div>

              {/* Description */}
              <div className="mt-8 prose prose-gray max-w-none">
                <h2 className="text-lg font-semibold text-gray-900">研修内容</h2>
                <div className="mt-3 whitespace-pre-wrap text-gray-600 leading-relaxed">
                  {seminar.description || "詳細は準備中です。"}
                </div>
              </div>

              {/* Instructor */}
              {instructor && (
                <div className="mt-8">
                  <h2 className="text-lg font-semibold text-gray-900 mb-3">
                    講師
                  </h2>
                  <InstructorPublicCard instructor={instructor} />
                </div>
              )}
            </div>

            {/* Sidebar - Booking */}
            <div>
              <Card className="sticky top-24">
                <CardContent className="p-6">
                  <div className="mb-4">
                    {displayPrice === 0 ? (
                      <p className="text-2xl font-bold text-green-600">無料</p>
                    ) : isSubscriber ? (
                      <div>
                        <p className="text-2xl font-bold text-brand-600">
                          無料
                          <span className="ml-2 text-sm font-normal text-gray-400 line-through">
                            ¥{displayPrice.toLocaleString()}
                          </span>
                        </p>
                        <p className="text-xs text-brand-600 mt-1">
                          サブスク会員特典
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-2xl font-bold text-gray-900">
                          ¥{displayPrice.toLocaleString()}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          サブスク会員なら無料
                        </p>
                      </div>
                    )}
                  </div>

                  {!(isOwner || isAdmin) && (
                    <BookingButton
                      seminarId={seminar.id}
                      isLoggedIn={!!user}
                      isSubscriber={isSubscriber}
                      isBooked={!!userBooking}
                      isFull={isFull}
                      price={displayPrice}
                      seminarType={seminar.seminar_type}
                    />
                  )}

                  {isFull && !(isOwner || isAdmin) && (
                    <p className="mt-3 text-center text-sm text-red-500">
                      この研修は満席です
                    </p>
                  )}

                  {userBooking && seminar.seminar_type !== "ondemand" && (
                    <ProxyAttendance
                      seminarId={seminar.id}
                      proxyName={proxyName}
                      locked={proxyLocked}
                    />
                  )}
                  {isProxyAttendee && !userBooking && (
                    <p className="mt-3 text-sm text-gray-700">
                      この講習は、代理出席として参加できます。
                    </p>
                  )}

                  {isOwner && seminar.seminar_type === "realtime" && (
                    <div className="mt-4 rounded-lg border border-[#2D8CFF]/30 bg-[#2D8CFF]/5 p-4">
                      <p className="mb-1 text-sm font-semibold text-gray-900">講師用：配信開始</p>
                      <p className="mb-3 text-xs text-gray-500">
                        ZoomのURLやホストキーは不要です。このボタンからホスト相当で入れます。
                      </p>
                      <ZoomMeeting
                        seminarId={seminar.id}
                        scheduledAt={seminar.scheduled_at}
                        durationMinutes={seminar.duration_minutes}
                        seminarType={seminar.seminar_type}
                        isBooked={!!userBooking}
                        isSubscriber={isSubscriber}
                        isFree={displayPrice === 0}
                        canHost
                        hasMeeting={!!(seminar.zoom_meeting_id || seminar.zoom_url)}
                      />
                    </div>
                  )}

                  {!isOwner && (
                    <div className="mt-4">
                      {seminar.seminar_type === "realtime" && !blockedByProxy && (
                        isInstructorGuest ? (
                          <p className="mb-2 text-xs text-gray-500">
                            {seminar.zoom_meeting_id || seminar.zoom_url
                              ? "担当でなくても、開始30分前からこのページで参加できます。配信の開始は担当講師が行います。"
                              : "配信ルームは、担当講師が開始するとこのページから参加できます。"}
                          </p>
                        ) : !(seminar.zoom_meeting_id || seminar.zoom_url) &&
                          (isSubscriber || displayPrice === 0 || !!userBooking || isProxyAttendee) ? (
                          <p className="text-xs text-gray-500">
                            参加ボタンは、担当講師が配信を始めてから出ます。
                          </p>
                        ) : null
                      )}
                      <ZoomMeeting
                        seminarId={seminar.id}
                        scheduledAt={seminar.scheduled_at}
                        durationMinutes={seminar.duration_minutes}
                        seminarType={seminar.seminar_type}
                        isBooked={(!!userBooking && !blockedByProxy) || isProxyAttendee}
                        isSubscriber={isSubscriber && !blockedByProxy}
                        isFree={displayPrice === 0}
                        canHost={false}
                        canJoin={isInstructorGuest && !blockedByProxy}
                        hasMeeting={!!(seminar.zoom_meeting_id || seminar.zoom_url)}
                        blockedMessage={
                          blockedByProxy
                            ? "この講習は代理出席にしています。申し込んだ本人は入れません。"
                            : null
                        }
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>

    </div>
  );
}
