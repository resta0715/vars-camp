import {
  toJstHour,
  toJstYmd,
  type OccupiedSlotPublic,
  type OccupyingEvent,
} from "@/lib/academy-schedule";
import { JAN_LAUNCH_CAMPAIGN, isJanLaunchYmd, janLaunchAt } from "@/lib/jan-launch";
import { isMissingRelation, publicBookingInstructorId } from "@/lib/jan-public-booking";
import type { SupabaseClient } from "@supabase/supabase-js";

export type CategoryLite = {
  id: string;
  name: string;
  color: string | null;
};

/** カレンダー用。講師名も instructor_id も出さない */
export function toOccupiedPublic(
  events: OccupyingEvent[],
  instructorId: string,
  ymd: string,
  categories: CategoryLite[]
): OccupiedSlotPublic[] {
  const catMap = new Map(categories.map((cat) => [cat.id, cat]));
  return events
    .filter((event) => toJstYmd(event.scheduled_at) === ymd)
    .map((event) => {
      const isOwn = event.instructor_id === instructorId;
      const cat = event.category_id ? catMap.get(event.category_id) : undefined;
      let title: string | null = null;
      if (event.kind === "seminar") {
        title = event.title?.trim() || null;
      } else if (isOwn) {
        title = event.title?.trim() || null;
      }
      return {
        hour: toJstHour(event.scheduled_at),
        kind: event.kind,
        isOwn,
        title,
        categoryId: event.category_id ?? null,
        categoryName: cat?.name ?? null,
        categoryColor: cat?.color ?? null,
      };
    });
}

export async function loadOccupyingEvents(
  admin: SupabaseClient,
  excludeSeminarId?: string
): Promise<OccupyingEvent[]> {
  const seminarSelectWithTaxonomy =
    "id, instructor_id, category_id, major_slugs, minor_slugs, scheduled_at, title, seminar_type";
  const seminarSelectLegacy =
    "id, instructor_id, category_id, scheduled_at, title, seminar_type";

  const [seminarResult, publicResult] = await Promise.all([
    admin
      .from("seminars")
      .select(seminarSelectWithTaxonomy)
      .not("scheduled_at", "is", null)
      .neq("seminar_type", "ondemand"),
    admin
      .from("jan_public_bookings")
      .select("id, ymd, hour")
      .eq("campaign", JAN_LAUNCH_CAMPAIGN),
  ]);

  let seminars = seminarResult.data as
    | {
        id: string;
        instructor_id: string;
        category_id: string | null;
        major_slugs?: string[] | null;
        minor_slugs?: string[] | null;
        scheduled_at: string | null;
        title: string | null;
        seminar_type: string | null;
      }[]
    | null;
  if (seminarResult.error) {
    const fallback = await admin
      .from("seminars")
      .select(seminarSelectLegacy)
      .not("scheduled_at", "is", null)
      .neq("seminar_type", "ondemand");
    if (fallback.error) throw new Error(fallback.error.message);
    seminars = fallback.data;
  }

  const events: OccupyingEvent[] = [];
  for (const row of seminars || []) {
    if (excludeSeminarId && row.id === excludeSeminarId) continue;
    if (!row.scheduled_at) continue;
    events.push({
      id: row.id,
      instructor_id: row.instructor_id,
      category_id: row.category_id,
      major_slugs: row.major_slugs || [],
      minor_slugs: row.minor_slugs || [],
      scheduled_at: row.scheduled_at,
      kind: "seminar",
      title: row.title,
    });
  }
  if (publicResult.error && !isMissingRelation(publicResult.error)) {
    throw new Error(publicResult.error.message);
  }
  const seminarSlotKeys = new Set(
    events
      .filter((event) => event.kind === "seminar")
      .map((event) => `${toJstYmd(event.scheduled_at)}:${toJstHour(event.scheduled_at)}`)
  );
  for (const row of publicResult.data || []) {
    if (!isJanLaunchYmd(row.ymd) || typeof row.hour !== "number") continue;
    if (seminarSlotKeys.has(`${row.ymd}:${row.hour}`)) continue;
    events.push({
      id: row.id,
      instructor_id: publicBookingInstructorId(row.id),
      category_id: null,
      major_slugs: [],
      minor_slugs: [],
      scheduled_at: janLaunchAt(row.ymd, row.hour).toISOString(),
      kind: "seminar",
      title: "1月ライブ講習",
    });
  }
  return events;
}

export type ViewerReservedSlot = {
  ymd: string;
  hour: number;
  title: string;
};

/** 視聴者向け。公開前の1月本予約は、入っているセミナータイトルを出す */
export function viewerReservedSlots(
  occupying: OccupyingEvent[],
  visibleDays: ReadonlySet<string>
): ViewerReservedSlot[] {
  const byDay = new Map<string, { hour: number; title: string; rank: number }>();
  for (const event of occupying) {
    const ymd = toJstYmd(event.scheduled_at);
    if (!isJanLaunchYmd(ymd) || visibleDays.has(ymd)) continue;
    const title = event.title?.trim() || "";
    const rank = event.kind === "seminar" && title ? 2 : title ? 1 : 0;
    const existing = byDay.get(ymd);
    if (existing && existing.rank > rank) continue;
    if (existing && existing.rank === rank && existing.title) continue;
    byDay.set(ymd, {
      hour: toJstHour(event.scheduled_at),
      title,
      rank,
    });
  }
  return Array.from(byDay, ([ymd, slot]) => ({
    ymd,
    hour: slot.hour,
    title: slot.title,
  }));
}
