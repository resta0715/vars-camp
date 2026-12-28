import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { ja } from "date-fns/locale";
import { isTempTestBookingYmd } from "@/lib/temp-test-booking";

export const ACADEMY_TZ = "Asia/Tokyo";
export const LECTURE_HOURS = [18, 19, 20] as const;
export type LectureHour = (typeof LECTURE_HOURS)[number];
export type Half = "first" | "second";

/** 0=日 … 6=土。日曜・月曜・火曜は閉じ、水〜土だけ開ける */
export const OPEN_WEEKDAYS = [3, 4, 5, 6] as const;
export const DEFAULT_SLOT_START = "18:00";
export const DEFAULT_SLOT_END = "21:00";

/** 旧ルール。同一小カテゴリは同じ日に重ねない、へ置き換えた。 */
export const SAME_CATEGORY_MIN_GAP_DAYS = 7;
/**
 * 同一講師の講習日の最短間隔（JSTの暦日差）。
 * 15日以上空ける = |ymd差| >= 15。1/16の次は最短1/31。
 */
export const INSTRUCTOR_MIN_GAP_DAYS = 15;

/** ライブ講習のサービス開始日（JST） */
export const SERVICE_START_YMD = "2027-01-16";

/**
 * 講師予約は、視聴者への公開日のこの月数前に開く。
 * 締めは公開日の前日。半月の全日程が同じ期間。2027年1月後半は別。
 */
export const BOOKING_OPEN_MONTHS_BEFORE_PUBLISH = 3;
/** 初回の2027年1月後半だけ。各開催日のこの日前に開き、締めは 2026-11-15 */
export const LAUNCH_JAN_BOOKING_OPEN_DAYS_BEFORE = 90;
/** 未実施（終了前）の予約を同時に持てる通常上限。1件終わればまた1件取れる。15日空きは別ルール */
export const INSTRUCTOR_MAX_OPEN_RESERVATIONS = 2;
/** この日（JST）までは未実施を同時1件に制限する。翌日以降は通常上限 */
export const INSTRUCTOR_OPEN_SINGLE_UNTIL_YMD = "2027-03-31";

export function instructorMaxOpenReservations(now = new Date()): number {
  return toJstYmd(now) <= INSTRUCTOR_OPEN_SINGLE_UNTIL_YMD ? 1 : INSTRUCTOR_MAX_OPEN_RESERVATIONS;
}

/** 規約・画面用。4月1日以降は、3月までの1件制限の文を出さない */
export function instructorSimultaneousLimitText(now = new Date()): string {
  if (instructorMaxOpenReservations(now) === 1) {
    return "未実施の予約は、1講師あたり、2027年3月31日までは同時に1件、4月1日からは同時に2件です。";
  }
  return "未実施の予約は、1講師あたり同時に2件です。";
}

export function instructorSimultaneousLimitShort(now = new Date()): string {
  if (instructorMaxOpenReservations(now) === 1) {
    return "未実施は2027年3月31日まで同時に1件、4月1日からは同時に2件。";
  }
  return "未実施は同時に2件。";
}

export function instructorSimultaneousHowToClause(now = new Date()): string {
  if (instructorMaxOpenReservations(now) === 1) {
    return "未実施の予約は2027年3月31日まで同時に1件、4月1日からは同時に2件です。";
  }
  return "未実施の予約は同時に2件です。";
}

export function instructorSimultaneousConsent(now = new Date()): string {
  const limit =
    instructorMaxOpenReservations(now) === 1
      ? "未実施は2027年3月31日まで同時1件、4月1日からは同時2件"
      : "未実施は同時2件";
  return `予約申請した時点で、受付期間・講師1人はその日に1件（2027年1月16日〜末は、1件入った日の残りの時刻も締まる）・${limit}・講習開始から60分でその1件は終わり、講習日の間は15日以上・同じ日に同じ小カテゴリは取れない・半月ごとの全体本数上限に同意します。希望日時の申請だけでは開催は確定しません。`;
}

/**
 * 初回開催（2027年1月16日〜末）の講師予約。
 * 開きは各開催日の90日前（1/16なら 2026-10-18）。閉じは 2026-11-15 で固定。
 * 11月15日以降は再開しない。2月以降の3ヶ月ルールには乗せない。
 */
export const LAUNCH_JAN_SECOND_HALF = {
  year: 2027,
  month: 1,
  half: "second" as const,
  bookingEndYmd: "2026-11-15",
};

export type OccupyingEvent = {
  id: string;
  instructor_id: string;
  category_id?: string | null;
  major_slugs?: string[] | null;
  minor_slugs?: string[] | null;
  scheduled_at: string;
  kind: "seminar" | "hold";
  title?: string | null;
};

/** カレンダー表示用。講師名や instructor_id は載せない */
export type OccupiedSlotPublic = {
  hour: number;
  kind: "seminar" | "hold";
  isOwn: boolean;
  title: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
};

export type BookingWindow = {
  year: number;
  month: number;
  half: Half;
  label: string;
  lectureStart: string;
  lectureEnd: string;
  bookingStart: string;
  bookingEnd: string;
  viewerPublishAt: string;
};

export const WEEKDAY_JA = ["日", "月", "火", "水", "木", "金", "土"] as const;

export type AcademyValidateInput = {
  instructorId: string;
  categoryId: string | null;
  minorSlugs?: string[] | null;
  ymd: string;
  hour: number;
  excludeId?: string;
  bypassWindow?: boolean;
  bypassQuota?: boolean;
  bypassCategory?: boolean;
  /** 一時設定。temp-test-booking.ts の期間だけ、開始日・受付期間・件数・間隔を見ない */
  allowTempTest?: boolean;
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function addMonths(
  year: number,
  month: number,
  delta: number
): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function toJstYmd(date: Date | string): string {
  return formatInTimeZone(new Date(date), ACADEMY_TZ, "yyyy-MM-dd");
}

export function toJstHour(date: Date | string): number {
  return Number(formatInTimeZone(new Date(date), ACADEMY_TZ, "H"));
}

export function toJstMinute(date: Date | string): number {
  return Number(formatInTimeZone(new Date(date), ACADEMY_TZ, "m"));
}

export function jstWeekday(ymd: string): number {
  const parsed = parseYmd(ymd);
  if (!parsed) return -1;
  return new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 3, 0, 0)).getUTCDay();
}

export function isOpenWeekday(ymd: string): boolean {
  return (OPEN_WEEKDAYS as readonly number[]).includes(jstWeekday(ymd));
}

export function weekdayClosedMessage(ymd: string): string | null {
  if (isOpenWeekday(ymd)) return null;
  return "講習日は水曜〜土曜です。日曜・月曜・火曜は受け付けていません";
}

export function formatYmdJa(ymd: string): string {
  const parsed = parseYmd(ymd);
  if (!parsed) return ymd;
  const weekday = WEEKDAY_JA[jstWeekday(ymd)] ?? "";
  return `${parsed.month}月${parsed.day}日（${weekday}）`;
}

export function eachYmdInclusive(startYmd: string, endYmd: string): string[] {
  if (!parseYmd(startYmd) || !parseYmd(endYmd) || startYmd > endYmd) return [];
  const out: string[] = [];
  let cursor = startYmd;
  while (cursor <= endYmd) {
    out.push(cursor);
    const next = addDaysYmd(cursor, 1);
    if (!next || next <= cursor) break;
    cursor = next;
  }
  return out;
}

export function shortLectureReason(reason: string | null): string | null {
  if (!reason) return null;
  if (reason.includes("水曜〜土曜") || reason.includes("日曜・月曜・火曜")) return "水〜土のみ";
  if (reason.includes("この時刻はすでに")) return "この時刻は予約済み";
  if (reason.includes("1日1枠")) return "この日は予約済み";
  if (reason.includes("未実施の予約は同時に")) {
    return reason.includes("1件まで") ? "未実施が1件まで" : "未実施が2件まで";
  }
  if (reason.includes("同一講師")) return "講師間隔15日未満";
  if (reason.includes("同じ小カテゴリ")) return "同じ日に同じ小カテゴリあり";
  if (reason.includes("それぞれ1回まで")) return "この区分は同カテゴリ済み";
  if (reason.includes("7日以上")) return "同カテゴリ間隔7日未満";
  if (reason.includes("全体で最大")) return "この区分は満席";
  if (reason.includes("1月前半は開催しません")) return "1月前半は開催なし";
  if (reason.includes("サービス開始")) return "サービス開始前";
  if (reason.includes("受付期間")) return "受付期間外";
  if (reason.includes("公開枠")) return "公開枠外";
  if (reason.includes("カテゴリを選択") || reason.includes("大カテゴリ") || reason.includes("小カテゴリ")) {
    return "カテゴリを選んでください";
  }
  if (reason.includes("18時・19時・20時")) return "時刻は18・19・20時";
  return reason.length > 22 ? `${reason.slice(0, 20)}…` : reason;
}

export function formatJst(
  date: Date | string,
  pattern: string
): string {
  return formatInTimeZone(new Date(date), ACADEMY_TZ, pattern, { locale: ja });
}

export function parseYmd(ymd: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > lastDayOfMonth(year, month)) return null;
  return { year, month, day };
}

/** 暦日の加減。JSTの日付文字列に対してカレンダー日だけずらす */
export function addDaysYmd(ymd: string, delta: number): string | null {
  const parsed = parseYmd(ymd);
  if (!parsed) return null;
  const utc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + delta));
  return `${utc.getUTCFullYear()}-${pad(utc.getUTCMonth() + 1)}-${pad(utc.getUTCDate())}`;
}

export function isLaunchJanSecondHalfYmd(ymd: string): boolean {
  const parsed = parseYmd(ymd);
  if (!parsed) return false;
  return (
    parsed.year === LAUNCH_JAN_SECOND_HALF.year &&
    parsed.month === LAUNCH_JAN_SECOND_HALF.month &&
    getHalf(parsed.day) === LAUNCH_JAN_SECOND_HALF.half
  );
}

export function getHalf(day: number): Half {
  return day <= 15 ? "first" : "second";
}

export function halfLabel(half: Half): string {
  return half === "first" ? "前半（1〜15日）" : "後半（16日〜月末）";
}

/** その半月の全体本数上限。開始前は 0。 */
export function platformSeminarLimitForHalf(
  year: number,
  month: number,
  half: Half
): number {
  if (year < 2027 || (year === 2027 && month === 1 && half === "first")) {
    return 0;
  }
  if (year === 2027 && month === 1 && half === "second") {
    return 5;
  }
  return 10;
}

export function startOfJstDay(year: number, month: number, day: number): Date {
  return fromZonedTime(`${year}-${pad(month)}-${pad(day)} 00:00:00`, ACADEMY_TZ);
}

export function endOfJstDay(year: number, month: number, day: number): Date {
  return fromZonedTime(`${year}-${pad(month)}-${pad(day)} 23:59:59.999`, ACADEMY_TZ);
}

export function jstLectureAt(ymd: string, hour: LectureHour | number): Date {
  return fromZonedTime(`${ymd} ${pad(hour)}:00:00`, ACADEMY_TZ);
}

/**
 * 半月ごとの講師予約受付。
 * 視聴者への公開日の3ヶ月前に開き、公開前日に締める。
 * 2027年1月後半だけ、各開催日の90日前から2026-11-15まで。
 */
export function instructorBookingWindow(ymd: string): { start: Date; end: Date } | null {
  const range = instructorBookingYmd(ymd);
  if (!range) return null;
  const openParsed = parseYmd(range.openYmd);
  const closeParsed = parseYmd(range.closeYmd);
  if (!openParsed || !closeParsed) return null;

  return {
    start: startOfJstDay(openParsed.year, openParsed.month, openParsed.day),
    end: endOfJstDay(closeParsed.year, closeParsed.month, closeParsed.day),
  };
}

export function instructorBookingYmd(ymd: string): { openYmd: string; closeYmd: string } | null {
  const parsed = parseYmd(ymd);
  if (!parsed) return null;

  if (isLaunchJanSecondHalfYmd(ymd)) {
    const openYmd = addDaysYmd(ymd, -LAUNCH_JAN_BOOKING_OPEN_DAYS_BEFORE);
    if (!openYmd) return null;
    return { openYmd, closeYmd: LAUNCH_JAN_SECOND_HALF.bookingEndYmd };
  }

  const publishYmd = toJstYmd(viewerPublishAt(parsed.year, parsed.month, getHalf(parsed.day)));
  const publishParsed = parseYmd(publishYmd);
  const closeYmd = addDaysYmd(publishYmd, -1);
  if (!publishParsed || !closeYmd) return null;

  const openMonth = addMonths(
    publishParsed.year,
    publishParsed.month,
    -BOOKING_OPEN_MONTHS_BEFORE_PUBLISH
  );
  const openYmd = `${openMonth.year}-${pad(openMonth.month)}-${pad(publishParsed.day)}`;
  if (!parseYmd(openYmd)) return null;
  return { openYmd, closeYmd };
}

export function isInstructorBookingOpen(ymd: string, now = new Date()): boolean {
  const booking = instructorBookingWindow(ymd);
  if (!booking) return false;
  const t = now.getTime();
  return t >= booking.start.getTime() && t <= booking.end.getTime();
}

export function viewerPublishAt(year: number, month: number, half: Half): Date {
  const prev = addMonths(year, month, -1);
  if (half === "first") {
    return startOfJstDay(prev.year, prev.month, 1);
  }
  return startOfJstDay(prev.year, prev.month, 16);
}

export function viewerPublishAtFromScheduled(scheduledAt: Date | string): Date | null {
  const ymd = toJstYmd(scheduledAt);
  const parsed = parseYmd(ymd);
  if (!parsed) return null;
  return viewerPublishAt(parsed.year, parsed.month, getHalf(parsed.day));
}

export function isLectureHour(hour: number): hour is LectureHour {
  return (LECTURE_HOURS as readonly number[]).includes(hour);
}

/**
 * 案内日より前に視聴者へ出す枠。2026-12-12 に 1/27 20:00 を足した。
 * 他の日程は viewerPublishAt（前半は前月1日、後半は前月16日）のまま。
 */
export const EARLY_VIEWER_SLOTS: readonly { ymd: string; hour: number }[] = [
  { ymd: "2027-01-16", hour: 18 },
  { ymd: "2027-01-21", hour: 19 },
  { ymd: "2027-01-23", hour: 20 },
  { ymd: "2027-01-27", hour: 20 },
  { ymd: "2027-01-30", hour: 20 },
];

export function earlyViewerSlotOf(
  scheduledAt: Date | string
): { ymd: string; hour: number } | null {
  const ymd = toJstYmd(scheduledAt);
  const hour = toJstHour(scheduledAt);
  if (toJstMinute(scheduledAt) !== 0) return null;
  return EARLY_VIEWER_SLOTS.find((slot) => slot.ymd === ymd && slot.hour === hour) ?? null;
}

export function isEarlyViewerSlot(scheduledAt: Date | string): boolean {
  return earlyViewerSlotOf(scheduledAt) !== null;
}

export function isVisibleToViewers(
  seminar: {
    seminar_type?: string | null;
    scheduled_at?: string | null;
    is_published?: boolean | null;
    is_approved?: boolean | null;
  },
  now = new Date()
): boolean {
  if (seminar.is_published !== true) return false;
  if (seminar.is_approved === false) return false;
  if (seminar.seminar_type === "ondemand" || !seminar.scheduled_at) {
    return true;
  }
  if (isEarlyViewerSlot(seminar.scheduled_at)) return true;
  const publishAt = viewerPublishAtFromScheduled(seminar.scheduled_at);
  if (!publishAt) return false;
  return now.getTime() >= publishAt.getTime();
}

const DEFAULT_LIVE_MINUTES = 60;
/** 開始済みでも duration 内なら一覧に残す。模擬枠の 720 分を拾う */
const VIEWER_LIVE_LOOKBACK_MS = 24 * 60 * 60 * 1000;

export function viewerSeminarLookbackIso(now = new Date()): string {
  return new Date(now.getTime() - VIEWER_LIVE_LOOKBACK_MS).toISOString();
}

/** 開始前、または開始後でも duration_minutes 内なら視聴者一覧に出す */
export function isUpcomingOrLiveSeminar(
  seminar: {
    seminar_type?: string | null;
    scheduled_at?: string | null;
    duration_minutes?: number | null;
  },
  now = new Date()
): boolean {
  if (seminar.seminar_type === "ondemand") return false;
  if (!seminar.scheduled_at) return false;
  const start = new Date(seminar.scheduled_at).getTime();
  if (!Number.isFinite(start)) return false;
  const minutes =
    typeof seminar.duration_minutes === "number" && seminar.duration_minutes > 0
      ? seminar.duration_minutes
      : DEFAULT_LIVE_MINUTES;
  return start + minutes * 60 * 1000 > now.getTime();
}

export function openBookingWindows(now = new Date(), monthsAhead = 8) {
  const todayYmd = toJstYmd(now);
  const parsed = parseYmd(todayYmd);
  if (!parsed) return [];

  const byHalf = new Map<string, BookingWindow>();

  const endMonth = addMonths(parsed.year, parsed.month, monthsAhead);
  const endYmd = `${endMonth.year}-${pad(endMonth.month)}-${pad(
    lastDayOfMonth(endMonth.year, endMonth.month)
  )}`;
  let cursor = SERVICE_START_YMD < todayYmd ? todayYmd : SERVICE_START_YMD;

  while (cursor <= endYmd) {
    const day = parseYmd(cursor);
    const booking = day ? instructorBookingWindow(cursor) : null;
    if (day && booking && isInstructorBookingOpen(cursor, now)) {
      const half = getHalf(day.day);
      const key = `${day.year}-${day.month}-${half}`;
      const existing = byHalf.get(key);
      if (!existing) {
        byHalf.set(key, {
          year: day.year,
          month: day.month,
          half,
          label: `${day.year}年${day.month}月${halfLabel(half)}`,
          lectureStart: cursor,
          lectureEnd: cursor,
          bookingStart: toJstYmd(booking.start),
          bookingEnd: toJstYmd(booking.end),
          viewerPublishAt: toJstYmd(viewerPublishAt(day.year, day.month, half)),
        });
      } else {
        existing.lectureEnd = cursor;
        existing.bookingEnd = toJstYmd(booking.end);
      }
    }
    const next = addDaysYmd(cursor, 1);
    if (!next || next <= cursor) break;
    cursor = next;
  }

  return Array.from(byHalf.values());
}

/** 講習開始から60分後までを「未実施」。終われば同時予約の枠が1つ空く */
export function isOpenInstructorReservation(event: OccupyingEvent, now = new Date()): boolean {
  const start = new Date(event.scheduled_at).getTime();
  if (!Number.isFinite(start)) return false;
  return start + 60 * 60 * 1000 > now.getTime();
}

function dayDiff(a: string, b: string): number {
  const left = parseYmd(a);
  const right = parseYmd(b);
  if (!left || !right) return 0;
  const ms =
    startOfJstDay(left.year, left.month, left.day).getTime() -
    startOfJstDay(right.year, right.month, right.day).getTime();
  return Math.round(ms / 86_400_000);
}

export function validateAcademyLecture(
  input: AcademyValidateInput,
  occupying: OccupyingEvent[],
  now = new Date()
): string | null {
  const parsed = parseYmd(input.ymd);
  if (!parsed) return "開催日を正しく選択してください";
  if (!isLectureHour(input.hour)) {
    return "開始時刻は18時・19時・20時のいずれかです";
  }

  const tempTest = Boolean(input.allowTempTest) && isTempTestBookingYmd(input.ymd);
  if (tempTest && jstLectureAt(input.ymd, input.hour).getTime() <= now.getTime()) {
    return "この時刻はもう過ぎています";
  }

  if (!tempTest && input.ymd < SERVICE_START_YMD) {
    return "サービス開始は2027年1月16日です。それより前の日程は入れられません";
  }

  const closed = weekdayClosedMessage(input.ymd);
  if (closed) return closed;

  const half = getHalf(parsed.day);
  const booking = instructorBookingWindow(input.ymd);
  if (!input.bypassWindow && !tempTest) {
    if (!booking || !isInstructorBookingOpen(input.ymd, now)) {
      if (booking) {
        return `この開催日の講師予約受付期間は${formatJst(booking.start, "yyyy年M月d日")}〜${formatJst(booking.end, "yyyy年M月d日")}です`;
      }
      return "開催日を正しく選択してください";
    }
  }

  const others = occupying.filter((event) => event.id !== input.excludeId);
  if (isLaunchJanSecondHalfYmd(input.ymd)) {
    const dayTaken = others.some((event) => toJstYmd(event.scheduled_at) === input.ymd);
    if (dayTaken) {
      return "この日はすでに予約が入っています（この期間は1日1枠です）";
    }
  }
  const sameHour = others.filter(
    (event) =>
      toJstYmd(event.scheduled_at) === input.ymd && toJstHour(event.scheduled_at) === input.hour
  );
  if (sameHour.length > 0) {
    return "この時刻はすでに予約が入っています";
  }

  const mySameDay = others.filter(
    (event) =>
      event.instructor_id === input.instructorId && toJstYmd(event.scheduled_at) === input.ymd
  );
  if (mySameDay.length > 0) {
    const hour = toJstHour(mySameDay[0].scheduled_at);
    return `この日はすでに${hour}時の枠が入っているため、他の時間は受け付けできません（1日1枠）`;
  }

  const sameMonth = others.filter((event) => {
    const eventParsed = parseYmd(toJstYmd(event.scheduled_at));
    if (!eventParsed) return false;
    return eventParsed.year === parsed.year && eventParsed.month === parsed.month;
  });
  const sameHalf = sameMonth.filter((event) => {
    const eventParsed = parseYmd(toJstYmd(event.scheduled_at));
    return eventParsed ? getHalf(eventParsed.day) === half : false;
  });

  if (!input.bypassQuota && !tempTest) {
    const mineOpen = others.filter(
      (event) =>
        event.instructor_id === input.instructorId && isOpenInstructorReservation(event, now)
    );
    const openCap = instructorMaxOpenReservations(now);
    if (mineOpen.length >= openCap) {
      const period = openCap === 1 ? "2027年3月末までは、" : "";
      return `${period}未実施の予約は同時に${openCap}件までです。1件終了後に、15日以上空ければ次を入れられます`;
    }
  }

  const mineAll = tempTest
    ? []
    : others.filter((event) => event.instructor_id === input.instructorId);
  for (const event of mineAll) {
    const gap = Math.abs(dayDiff(input.ymd, toJstYmd(event.scheduled_at)));
    if (gap < INSTRUCTOR_MIN_GAP_DAYS) {
      return `同一講師の講習日の間は${INSTRUCTOR_MIN_GAP_DAYS}日以上空けてください`;
    }
  }

  const halfLimit = platformSeminarLimitForHalf(parsed.year, parsed.month, half);
  const halfCounted = isLaunchJanSecondHalfYmd(input.ymd)
    ? sameHalf
    : sameHalf.filter((event) => event.kind === "seminar");
  if (!tempTest && halfCounted.length >= halfLimit) {
    if (halfLimit <= 0) {
      return "サービス開始は2027年1月16日です。1月前半は開催しません";
    }
    return `${parsed.year}年${parsed.month}月${halfLabel(half)}は全体で最大${halfLimit}本です`;
  }

  const minorSlugs = (input.minorSlugs || []).filter(Boolean);
  if (!input.bypassCategory && minorSlugs.length === 0 && !input.categoryId) {
    return "カテゴリを選択してください";
  }
  if (!input.bypassCategory && minorSlugs.length === 0) {
    return "小カテゴリを選択してください";
  }
  if (!input.bypassCategory && minorSlugs.length > 0) {
    const taken = others.some((event) => {
      if (event.kind !== "seminar") return false;
      if (toJstYmd(event.scheduled_at) !== input.ymd) return false;
      const existing = event.minor_slugs || [];
      return existing.some((slug) => minorSlugs.includes(slug));
    });
    if (taken) {
      return "同じ日に同じ小カテゴリの講習がすでに入っています";
    }
  }

  return null;
}

export function slotStatusForDate(
  ymd: string,
  occupying: OccupyingEvent[],
  instructorId: string,
  categoryId: string | null,
  options?: {
    bypassWindow?: boolean;
    bypassQuota?: boolean;
    bypassCategory?: boolean;
    allowTempTest?: boolean;
    excludeId?: string;
    extraCheck?: (hour: LectureHour) => string | null;
    minorSlugs?: string[] | null;
  }
) {
  const parsed = parseYmd(ymd);
  const hours = LECTURE_HOURS.map((hour) => {
    let error = parsed
      ? validateAcademyLecture(
          {
            instructorId,
            categoryId,
            minorSlugs: options?.minorSlugs,
            ymd,
            hour,
            excludeId: options?.excludeId,
            bypassWindow: options?.bypassWindow,
            bypassQuota: options?.bypassQuota,
            bypassCategory: options?.bypassCategory,
            allowTempTest: options?.allowTempTest,
          },
          occupying
        )
      : "開催日を正しく選択してください";
    if (!error && options?.extraCheck) {
      error = options.extraCheck(hour);
    }
    return {
      hour,
      available: !error,
      reason: error,
      shortReason: shortLectureReason(error),
    };
  });

  if (!parsed) {
    return {
      ymd,
      half: null as Half | null,
      hours,
      viewerPublishAt: null as string | null,
      booking: null as { start: string; end: string; open: boolean } | null,
      platformLimit: null as number | null,
      platformUsed: 0,
    };
  }

  const half = getHalf(parsed.day);
  const tempTest = Boolean(options?.allowTempTest) && isTempTestBookingYmd(ymd);
  const booking = tempTest ? null : instructorBookingWindow(ymd);
  const now = Date.now();
  const platformLimit = platformSeminarLimitForHalf(parsed.year, parsed.month, half);
  const countHolds = isLaunchJanSecondHalfYmd(ymd);
  const platformUsed = occupying.filter((event) => {
    if (event.id === options?.excludeId) return false;
    if (!countHolds && event.kind !== "seminar") return false;
    const eventParsed = parseYmd(toJstYmd(event.scheduled_at));
    if (!eventParsed) return false;
    return (
      eventParsed.year === parsed.year &&
      eventParsed.month === parsed.month &&
      getHalf(eventParsed.day) === half
    );
  }).length;
  return {
    ymd,
    half,
    hours,
    viewerPublishAt: toJstYmd(viewerPublishAt(parsed.year, parsed.month, half)),
    booking: booking
      ? {
          start: toJstYmd(booking.start),
          end: toJstYmd(booking.end),
          open: now >= booking.start.getTime() && now <= booking.end.getTime(),
        }
      : null,
    platformLimit,
    platformUsed,
  };
}
