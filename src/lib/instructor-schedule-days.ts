import { toOccupiedPublic, type CategoryLite } from "@/lib/academy-occupying";
import {
  LECTURE_HOURS,
  eachYmdInclusive,
  isLectureHour,
  isOpenWeekday,
  jstLectureAt,
  jstWeekday,
  toJstYmd,
  shortLectureReason,
  slotStatusForDate,
  type OccupiedSlotPublic,
  type OccupyingEvent,
} from "@/lib/academy-schedule";
import { isWithinAvailability } from "@/lib/scheduling";
import type { InstructorAvailability } from "@/types/database";

export type ScheduleHourStatus = {
  hour: (typeof LECTURE_HOURS)[number];
  available: boolean;
  reason: string | null;
  shortReason: string | null;
  occupied: OccupiedSlotPublic | null;
};

export type ScheduleDayStatus = {
  ymd: string;
  weekday: number;
  openWeekday: boolean;
  half: "first" | "second" | null;
  hours: ScheduleHourStatus[];
  occupied: OccupiedSlotPublic[];
  similarCategory: boolean;
  anySelectable: boolean;
  dayShortReason: string | null;
  viewerPublishAt: string | null;
  booking: { start: string; end: string; open: boolean } | null;
  platformLimit: number | null;
  platformUsed: number;
};

export function buildInstructorScheduleDays(input: {
  fromYmd: string;
  toYmd: string;
  occupying: OccupyingEvent[];
  instructorId: string;
  categoryId: string | null;
  minorSlugs?: string[] | null;
  durationMinutes: number;
  availability: InstructorAvailability[];
  categories: CategoryLite[];
  bypassWindow?: boolean;
  bypassQuota?: boolean;
  bypassCategory?: boolean;
  allowTempTest?: boolean;
  excludeId?: string;
}): ScheduleDayStatus[] {
  const duration = Number.isFinite(input.durationMinutes)
    ? Math.max(15, input.durationMinutes)
    : 60;

  return eachYmdInclusive(input.fromYmd, input.toYmd).map((ymd) => {
    const occupied = toOccupiedPublic(
      input.occupying,
      input.instructorId,
      ymd,
      input.categories
    );
    const occupiedByHour = new Map<number, OccupiedSlotPublic>();
    for (const slot of occupied) {
      if (!occupiedByHour.has(slot.hour)) occupiedByHour.set(slot.hour, slot);
    }

    const status = slotStatusForDate(
      ymd,
      input.occupying,
      input.instructorId,
      input.categoryId,
      {
        bypassWindow: input.bypassWindow,
        bypassQuota: input.bypassQuota,
        bypassCategory: input.bypassCategory,
        allowTempTest: input.allowTempTest,
        excludeId: input.excludeId,
        minorSlugs: input.minorSlugs,
        extraCheck: (hour) => {
          if (!isLectureHour(hour)) return "開始時刻は18時・19時・20時のいずれかです";
          const iso = jstLectureAt(ymd, hour).toISOString();
          if (!isWithinAvailability(iso, duration, input.availability)) {
            return "公開枠の範囲外です";
          }
          return null;
        },
      }
    );

    const hours: ScheduleHourStatus[] = LECTURE_HOURS.map((hour) => {
      const base = status.hours.find((item) => item.hour === hour);
      const reason = base?.reason ?? null;
      return {
        hour,
        available: Boolean(base?.available),
        reason,
        shortReason: base?.shortReason ?? shortLectureReason(reason),
        occupied: occupiedByHour.get(hour) ?? null,
      };
    });

    const similarCategory = Boolean(
      (input.minorSlugs &&
        input.minorSlugs.length > 0 &&
        input.occupying.some((event) => {
          if (event.kind !== "seminar") return false;
          if (toJstYmd(event.scheduled_at) !== ymd) return false;
          const existing = event.minor_slugs || [];
          return existing.some((slug) => input.minorSlugs!.includes(slug));
        })) ||
        (input.categoryId && occupied.some((slot) => slot.categoryId === input.categoryId))
    );
    const anySelectable = hours.some((item) => item.available);
    const dayShortReason = !isOpenWeekday(ymd)
      ? "水〜土のみ"
      : anySelectable
        ? null
        : hours.find((item) => item.shortReason)?.shortReason ?? "予約不可";

    return {
      ymd,
      weekday: jstWeekday(ymd),
      openWeekday: isOpenWeekday(ymd),
      half: status.half,
      hours,
      occupied,
      similarCategory,
      anySelectable,
      dayShortReason,
      viewerPublishAt: status.viewerPublishAt,
      booking: status.booking,
      platformLimit: status.platformLimit,
      platformUsed: status.platformUsed,
    };
  });
}
