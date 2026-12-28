import Link from "next/link";
import { Calendar, Clock, Video, MapPin, Play, Users, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CategoryBadges } from "@/components/seminars/category-badges";

export const dynamic = "force-dynamic";

import { pageTitle } from "@/lib/brand";
import { formatJst, isUpcomingOrLiveSeminar, isVisibleToViewers } from "@/lib/academy-schedule";
import { viewerSeminarPrice } from "@/lib/pricing";
import { publicInstructorName } from "@/lib/instructor-profile-view";
import { loadPersonMajorSlugs } from "@/lib/person-category-prefs";
import { seminarVisibleForMajors } from "@/lib/seminar-taxonomy";

export const metadata = {
  title: pageTitle("研修一覧"),
};

const typeLabels: Record<string, { label: string; variant: "realtime" | "ondemand" | "inperson" }> = {
  realtime: { label: "ライブ", variant: "realtime" },
  ondemand: { label: "オンデマンド", variant: "ondemand" },
  in_person: { label: "会場開催", variant: "inperson" },
};

export default async function SeminarsPage() {
  const supabase = await createClient();
  const personMajors = await loadPersonMajorSlugs();

  const { data: seminars } = await supabase
    .from("seminars")
    .select(`
        *,
        instructor:profiles!seminars_instructor_id_fkey(full_name, avatar_url, name_public),
        category:categories!seminars_category_id_fkey(name, color)
      `)
    .eq("is_published", true)
    .order("scheduled_at", { ascending: true });

  const visible = (seminars || []).filter(
    (s) => isVisibleToViewers(s) && seminarVisibleForMajors(s, personMajors)
  );
  const upcomingSeminars = visible.filter((s) => isUpcomingOrLiveSeminar(s));
  const ondemandSeminars = visible.filter(
    (s) => s.seminar_type === "ondemand"
  );

  return (
    <div className="flex flex-1 flex-col">

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">研修一覧</h1>
            <p className="mt-2 text-gray-500">
              あなたのサロンの成長に必要な研修を見つけましょう。
              {personMajors.length > 0
                ? " プロフィールで選んだ大カテゴリの講習を表示しています。"
                : ""}
            </p>
          </div>

          {/* Upcoming Live/In-Person */}
          <section className="mb-12">
            <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold text-gray-900">
              <Calendar className="h-5 w-5 text-brand-500" />
              今後のライブ研修
            </h2>
            {upcomingSeminars.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-gray-400">現在予定されている研修はありません</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {upcomingSeminars.map((s) => {
                  const typeInfo = typeLabels[s.seminar_type];
                  const instructor = s.instructor as any;
                  const category = s.category as any;
                  const instructorName = publicInstructorName(
                    instructor?.full_name,
                    instructor?.name_public
                  );
                  return (
                    <Link key={s.id} href={`/seminars/${s.id}`}>
                      <Card className="h-full hover:shadow-md transition-shadow">
                        <CardContent className="p-5">
                          <div className="flex items-center justify-between mb-3">
                            <Badge variant={typeInfo?.variant}>{typeInfo?.label}</Badge>
                            {viewerSeminarPrice(s.price) === 0 ? (
                              <Badge variant="secondary">無料</Badge>
                            ) : (
                              <span className="text-sm font-semibold text-gray-700">
                                ¥{viewerSeminarPrice(s.price).toLocaleString()}
                              </span>
                            )}
                          </div>
                          <div className="mb-2">
                            <CategoryBadges seminar={s} fallbackName={category?.name} fallbackColor={category?.color} />
                          </div>
                          <h3 className="font-semibold text-gray-900 line-clamp-2">
                            {s.title}
                          </h3>
                          <div className="mt-3 space-y-1.5">
                            {s.scheduled_at && (
                              <div className="flex items-center gap-1.5 text-xs text-gray-500">
                                <Calendar className="h-3 w-3" />
                                {formatJst(s.scheduled_at, "M/d（E）HH:mm")}
                              </div>
                            )}
                            <div className="flex items-center gap-1.5 text-xs text-gray-500">
                              <Clock className="h-3 w-3" />
                              {s.duration_minutes}分
                            </div>
                            {s.seminar_type === "realtime" && (
                              <div className="flex items-center gap-1.5 text-xs text-gray-500">
                                <Video className="h-3 w-3" />
                                Zoom
                              </div>
                            )}
                          </div>
                          {instructorName && (
                            <div className="mt-3 flex items-center gap-1.5 text-xs text-gray-500 border-t border-gray-100 pt-3">
                              <Users className="h-3 w-3" />
                              {instructorName}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* On-demand */}
          <section>
            <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold text-gray-900">
              <Play className="h-5 w-5 text-blue-500" />
              オンデマンド動画
            </h2>
            {ondemandSeminars.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-gray-400">オンデマンド動画はまだありません</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {ondemandSeminars.map((s) => {
                  const category = s.category as any;
                  const instructor = s.instructor as any;
                  const instructorName = publicInstructorName(
                    instructor?.full_name,
                    instructor?.name_public
                  );
                  return (
                    <Link key={s.id} href={`/seminars/${s.id}`}>
                      <Card className="h-full hover:shadow-md transition-shadow">
                        <CardContent className="p-5">
                          <div className="flex items-center justify-between mb-3">
                            <Badge variant="ondemand">オンデマンド</Badge>
                            {viewerSeminarPrice(s.price) === 0 ? (
                              <Badge variant="secondary">無料</Badge>
                            ) : (
                              <span className="text-sm font-semibold text-gray-700">
                                ¥{viewerSeminarPrice(s.price).toLocaleString()}
                              </span>
                            )}
                          </div>
                          <h3 className="font-semibold text-gray-900 line-clamp-2">
                            {s.title}
                          </h3>
                          <div className="mt-2">
                            <CategoryBadges seminar={s} fallbackName={category?.name} fallbackColor={category?.color} />
                          </div>
                          {instructorName && (
                            <div className="mt-3 flex items-center gap-1.5 text-xs text-gray-500 border-t border-gray-100 pt-3">
                              <Users className="h-3 w-3" />
                              {instructorName}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>

    </div>
  );
}
