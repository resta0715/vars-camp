import { createClient } from "@/lib/supabase/server";
import { ScheduleCalendar } from "@/components/schedule/calendar";
import { loadPersonMajorSlugs } from "@/lib/person-category-prefs";
import { SEMINAR_MAJORS, seminarVisibleForMajors } from "@/lib/seminar-taxonomy";
import {
  isUpcomingOrLiveSeminar,
  isVisibleToViewers,
  toJstYmd,
  viewerSeminarLookbackIso,
} from "@/lib/academy-schedule";
import { loadOccupyingEvents, viewerReservedSlots } from "@/lib/academy-occupying";
import { redactPublicInstructorName } from "@/lib/instructor-profile-view";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

import { pageTitle } from "@/lib/brand";

export const metadata = {
  title: pageTitle("研修スケジュール"),
};

export default async function SchedulePage() {
  const supabase = await createClient();
  const personMajors = await loadPersonMajorSlugs();

  const { data: seminars } = await supabase
    .from("seminars")
    .select(`
        *,
        instructor:profiles!seminars_instructor_id_fkey(id, full_name, avatar_url, line_picture_url, name_public),
        category:categories!seminars_category_id_fkey(id, name, slug, color, icon)
      `)
    .eq("is_published", true)
    .gte("scheduled_at", viewerSeminarLookbackIso())
    .order("scheduled_at", { ascending: true });

  const visibleSeminars = (seminars || [])
    .filter(
      (seminar) =>
        isVisibleToViewers(seminar) &&
        isUpcomingOrLiveSeminar(seminar) &&
        seminarVisibleForMajors(seminar, personMajors)
    )
    .map((seminar) => {
      const instructor = seminar.instructor as
        | {
            full_name?: string | null;
            name_public?: boolean | null;
            avatar_url?: string | null;
            line_picture_url?: string | null;
          }
        | null;
      const withPhoto = instructor
        ? {
            ...instructor,
            avatar_url: instructor.avatar_url || instructor.line_picture_url || null,
          }
        : instructor;
      return {
        ...seminar,
        instructor: withPhoto ? redactPublicInstructorName(withPhoto) : withPhoto,
      };
    });

  const visibleDays = new Set(
    visibleSeminars
      .map((seminar) => (seminar.scheduled_at ? toJstYmd(seminar.scheduled_at) : ""))
      .filter(Boolean)
  );

  let reservedSlots: { ymd: string; hour: number; title: string }[] = [];
  try {
    const admin = createAdminClient();
    const occupying = await loadOccupyingEvents(admin);
    reservedSlots = viewerReservedSlots(occupying, visibleDays);
  } catch {
    reservedSlots = [];
  }

  return (
    <div className="flex flex-1 flex-col">

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">研修スケジュール</h1>
            <p className="mt-2 text-gray-500">
              今後の研修予定を確認して、気になる研修に参加しましょう。ライブ講習は半月単位で公開されます（前半開催は前月1日から、後半開催は前月16日から）。1月16日以降に出ているタイトルは、本予約が確定した講習です。
            </p>
          </div>

          {personMajors.length > 0 && (
            <p className="mb-4 text-sm text-gray-600">
              プロフィールで選んだ大カテゴリの講習を表示しています。今日の模擬講習は確認用に残しています。
            </p>
          )}
          <ScheduleCalendar
            seminars={visibleSeminars}
            categories={SEMINAR_MAJORS.map((major) => ({
              id: major.slug,
              name: major.name,
              slug: major.slug,
              description: null,
              color: major.color,
              icon: major.icon,
              sort_order: major.sortOrder,
              created_at: "",
            }))}
            userRole={null}
            reservedSlots={reservedSlots}
          />
        </div>
      </main>

    </div>
  );
}
