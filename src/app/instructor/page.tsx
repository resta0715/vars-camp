import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus, Calendar, Users, BarChart3, Clock, UserCircle, CalendarClock, Settings } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SeminarListCard } from "@/components/instructor/seminar-list-card";

import { pageTitle } from "@/lib/brand";
import { LineConnectBanner } from "@/components/line/line-connect-banner";
import { INSTRUCTOR_LINE_CONNECT_PATH } from "@/lib/line-connect";
import { RoleSwitcher } from "@/components/admin/role-switcher";
import { canSwitchRole } from "@/lib/admin-access";

export const metadata = {
  title: pageTitle("講師パネル"),
};

export default async function InstructorDashboard() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login?redirect=/instructor");

  const [{ data: profile }, { data: mySeminars }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, role, full_name, avatar_url, email, line_user_id")
      .eq("id", user.id)
      .single(),
    supabase
      .from("seminars")
      .select(`
      id, title, seminar_type, scheduled_at, duration_minutes, capacity, is_published, is_approved,
      zoom_meeting_id, zoom_url,
      category:categories!seminars_category_id_fkey(name, color),
      bookings:bookings(count)
    `)
      .eq("instructor_id", user.id)
      .order("scheduled_at", { ascending: false })
      .limit(20),
  ]);

  if (!profile || !["instructor", "admin"].includes(profile.role)) {
    redirect("/api/auth/adopt-instructor?redirect=/instructor");
  }

  const now = new Date();
  const todayJst = now.toLocaleDateString("en-CA", { timeZone: "Asia/Tokyo" });
  const isTodayJst = (iso: string) =>
    new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Tokyo" }) === todayJst;

  const upcomingSeminars = (mySeminars || []).filter(
    (s) => s.scheduled_at && new Date(s.scheduled_at) > now
  );
  const pastSeminars = (mySeminars || []).filter(
    (s) => s.scheduled_at && new Date(s.scheduled_at) <= now
  );
  const todayLiveSeminars = (mySeminars || []).filter(
    (s) => s.seminar_type === "realtime" && s.scheduled_at && isTodayJst(s.scheduled_at)
  );
  const upcomingExceptToday = upcomingSeminars.filter(
    (s) => !s.scheduled_at || !isTodayJst(s.scheduled_at)
  );
  const pastExceptToday = pastSeminars.filter(
    (s) => !s.scheduled_at || !isTodayJst(s.scheduled_at)
  );

  const showRoleSwitcher = canSwitchRole(profile.email || user.email);

  return (
    <div className="flex flex-1 flex-col bg-gray-50">

      {showRoleSwitcher && (
        <div className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6 lg:px-8">
          <RoleSwitcher currentRole={profile.role} userId={profile.id} />
        </div>
      )}

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-8 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">講師パネル</h1>
              <p className="mt-1 text-gray-500">
                講習の申請と管理ができます。使い方は
                <Link href="/for-instructors/how-to" className="mx-1 font-medium text-brand-600 hover:underline">
                  こちら
                </Link>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/instructor/availability">
                <Button variant="outline">
                  <CalendarClock className="mr-1.5 h-4 w-4" />
                  公開枠
                </Button>
              </Link>
              <Link href="/dashboard/settings">
                <Button variant="outline">
                  <Settings className="mr-1.5 h-4 w-4" />
                  マイページ設定・カテゴリ
                </Button>
              </Link>
              <Link href="/instructor/profile">
                <Button variant="outline">
                  <UserCircle className="mr-1.5 h-4 w-4" />
                  プロフィール編集
                </Button>
              </Link>
              <Link href="/instructor/seminars/new">
                <Button>
                  <Plus className="mr-1.5 h-4 w-4" />
                  講習を申請する
                </Button>
              </Link>
            </div>
          </div>

          <div className="mb-8 rounded-2xl border border-brand-100 bg-white p-5">
            <p className="text-sm font-semibold text-gray-900">講習の入れ方</p>
            <ol className="mt-3 space-y-2 text-sm text-gray-700">
              <li>1. 公開枠は未設定でも、水〜土 18時・19時・20時に申請できます</li>
              <li>2. 「講習を申請する」で、カテゴリ・日時・タイトルを入れて申請する</li>
              <li>3. 事務局が承認すると開催が確定する。申請しただけでは確定しません</li>
            </ol>
          </div>

          {!profile.line_user_id && (
            <div className="mb-8">
              <LineConnectBanner href={INSTRUCTOR_LINE_CONNECT_PATH} isInstructor />
            </div>
          )}

          {/* Stats */}
          <div className="mb-8 grid gap-4 sm:grid-cols-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-100">
                    <Calendar className="h-5 w-5 text-brand-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{upcomingSeminars.length}</p>
                    <p className="text-xs text-gray-500">予定の研修</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100">
                    <BarChart3 className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{pastSeminars.length}</p>
                    <p className="text-xs text-gray-500">実施済み</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
                    <Users className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">
                      {(mySeminars || []).reduce(
                        (sum, s) => sum + ((s.bookings as any)?.[0]?.count || 0),
                        0
                      )}
                    </p>
                    <p className="text-xs text-gray-500">総予約数</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100">
                    <Clock className="h-5 w-5 text-orange-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">
                      {(mySeminars || []).reduce((sum, s) => sum + s.duration_minutes, 0)}分
                    </p>
                    <p className="text-xs text-gray-500">総研修時間</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {todayLiveSeminars.length > 0 && (
            <section className="mb-8">
              <h2 className="mb-4 text-lg font-semibold text-gray-900">本日のライブ講習</h2>
              <div className="space-y-3">
                {todayLiveSeminars.map((seminar) => (
                  <SeminarListCard key={seminar.id} seminar={seminar} highlight />
                ))}
              </div>
            </section>
          )}

          <h2 className="mb-4 text-lg font-semibold text-gray-900">今後の講習</h2>
          {upcomingExceptToday.length === 0 && todayLiveSeminars.length > 0 && (
            <p className="mb-2 text-sm text-gray-500">本日以外の予定はありません</p>
          )}
          {upcomingExceptToday.length === 0 && todayLiveSeminars.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center">
                <Calendar className="mx-auto h-12 w-12 text-gray-300" />
                <p className="mt-4 text-gray-500">今後の講習はまだありません</p>
                <Link href="/instructor/seminars/new" className="mt-4 inline-block">
                  <Button size="sm">講習を申請する</Button>
                </Link>
              </CardContent>
            </Card>
          )}
          {upcomingExceptToday.length > 0 && (
            <div className="space-y-3">
              {upcomingExceptToday.map((seminar) => (
                <SeminarListCard key={seminar.id} seminar={seminar} />
              ))}
            </div>
          )}

          {pastExceptToday.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-4 text-lg font-semibold text-gray-900">実施済み</h2>
              <div className="space-y-3">
                {pastExceptToday.map((seminar) => (
                  <SeminarListCard key={seminar.id} seminar={seminar} />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
