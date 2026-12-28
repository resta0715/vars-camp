import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Calendar, Clock, Users, Video } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ZoomMeeting } from "@/components/seminars/zoom-meeting";
import { SeminarEditForm } from "@/components/instructor/seminar-edit-form";
import { CategoryBadges } from "@/components/seminars/category-badges";
import { canAccessAdmin } from "@/lib/admin-access";
import { formatJst } from "@/lib/academy-schedule";
import { pageTitle } from "@/lib/brand";

export const metadata = {
  title: pageTitle("配信開始"),
};

export default async function InstructorSeminarPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/auth/login?redirect=/instructor/seminars/${id}`);

  const [{ data: profile }, { data: seminar }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, role, full_name, avatar_url, email")
      .eq("id", user.id)
      .single(),
    supabase
      .from("seminars")
      .select(
      `
      id, title, description, seminar_type, scheduled_at, duration_minutes,
      capacity, is_published, is_approved, instructor_id,
      zoom_meeting_id, zoom_url, recording_url,
      major_slugs, minor_slugs, category_other_text,
      category:categories!seminars_category_id_fkey(name, color),
      bookings:bookings(count)
    `
      )
      .eq("id", id)
      .single()
      .then(async (result) => {
        if (!result.error) return result;
        return supabase
          .from("seminars")
          .select(
          `
          id, title, description, seminar_type, scheduled_at, duration_minutes,
          capacity, is_published, is_approved, instructor_id,
          zoom_meeting_id, zoom_url, recording_url,
          category:categories!seminars_category_id_fkey(name, color),
          bookings:bookings(count)
        `
          )
          .eq("id", id)
          .single();
      }),
  ]);

  if (!profile || !["instructor", "admin"].includes(profile.role)) {
    redirect(`/api/auth/adopt-instructor?redirect=${encodeURIComponent(`/instructor/seminars/${id}`)}`);
  }

  if (!seminar) notFound();

  const isAdmin = canAccessAdmin(profile.role, profile.email || user.email);
  if (seminar.instructor_id !== user.id && !isAdmin) {
    notFound();
  }

  const category = Array.isArray(seminar.category) ? seminar.category[0] : seminar.category;
  const bookingCount = (seminar.bookings as { count: number }[] | null)?.[0]?.count || 0;
  const isRealtime = seminar.seminar_type === "realtime";
  const hasMeeting = !!(seminar.zoom_meeting_id || seminar.zoom_url);

  return (
    <div className="flex flex-1 flex-col bg-gray-50">

      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
          <Link
            href="/instructor"
            className="mb-6 inline-flex items-center text-sm text-gray-500 hover:text-gray-700"
          >
            <ArrowLeft className="mr-1 h-4 w-4" />
            講師パネルに戻る
          </Link>

          <div className="mb-6 flex flex-wrap items-center gap-2">
            {isRealtime && <Badge variant="realtime">ライブ研修</Badge>}
            {seminar.seminar_type === "ondemand" && (
              <Badge variant="ondemand">オンデマンド</Badge>
            )}
            {seminar.seminar_type === "in_person" && (
              <Badge variant="inperson">会場開催</Badge>
            )}
            <CategoryBadges
              seminar={seminar}
              fallbackName={category?.name}
              fallbackColor={category?.color}
            />
            {!seminar.is_published && <Badge variant="secondary">非公開</Badge>}
            {!seminar.is_approved && seminar.is_published && (
              <Badge variant="outline">承認待ち</Badge>
            )}
          </div>

          {!seminar.is_approved && seminar.is_published && (
            <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              申請を受け付けました。事務局が承認すると開催が確定します。
            </p>
          )}

          <h1 className="text-2xl font-bold text-gray-900">{seminar.title}</h1>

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
            <div className="flex items-center gap-1.5">
              <Users className="h-4 w-4" />
              予約 {bookingCount}名
              {seminar.capacity && ` / 定員${seminar.capacity}名`}
            </div>
          </div>

          {isRealtime ? (
            <Card className="mt-8 border-[#2D8CFF]/30">
              <CardContent className="space-y-4 p-6">
                <div className="flex items-center gap-2">
                  <Video className="h-5 w-5 text-[#2D8CFF]" />
                  <h2 className="text-lg font-semibold text-gray-900">配信を開始する</h2>
                </div>
                <p className="text-sm text-gray-600 leading-relaxed">
                  このページからホスト相当で入れます。ZoomのURLやホストキーは配りません。
                  受講者は公開の講習ページから「サイト内で参加する」で入ります。
                  講師は開始30分前を待たず、いつでも開始できます。
                </p>
                {!hasMeeting && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    配信ルームはまだありません。下のボタンを押すと、開始と同時に自動作成します。
                    失敗したときは同じボタンをもう一度押すか、運営に連絡してください。
                  </p>
                )}
                <ZoomMeeting
                  seminarId={seminar.id}
                  scheduledAt={seminar.scheduled_at}
                  durationMinutes={seminar.duration_minutes}
                  seminarType={seminar.seminar_type}
                  isBooked
                  isSubscriber={false}
                  isFree={false}
                  canHost
                  hasMeeting={hasMeeting}
                />
              </CardContent>
            </Card>
          ) : (
            <Card className="mt-8">
              <CardContent className="p-6 text-sm text-gray-600">
                この研修はライブ配信ではありません。配信開始はライブ研修のみです。
              </CardContent>
            </Card>
          )}

          <SeminarEditForm
            seminarId={seminar.id}
            title={seminar.title}
            description={seminar.description || ""}
          />

          {seminar.recording_url && (
            <Card className="mt-6">
              <CardContent className="p-6 text-sm text-gray-700">
                アーカイブを視聴ページへ戻してあります。
                <a
                  href={seminar.recording_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-2 font-medium text-brand-700 underline"
                >
                  録画を開く
                </a>
              </CardContent>
            </Card>
          )}

          <div className="mt-6">
            <Button asChild variant="outline">
              <Link href={`/seminars/${seminar.id}`}>公開の講習ページを開く</Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
