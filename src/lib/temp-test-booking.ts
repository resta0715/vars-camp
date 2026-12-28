import type { BookingWindow } from "@/lib/academy-schedule";

/**
 * 【一時設定】2026-12-28 の講師予約テスト用。
 * 2026年12月の残りと2027年1月1日〜15日を、下の4アカウントだけ予約できるようにする。
 * 戻すときは TEMP_TEST_BOOKING_ENABLED を false にする。1月16日以降のルールには触れない。
 */
export const TEMP_TEST_BOOKING_ENABLED = true;

const TEMP_TEST_BOOKING_START_YMD = "2026-12-28";
const TEMP_TEST_BOOKING_END_YMD = "2027-01-15";

const TEMP_TEST_BOOKING_EMAILS = [
  "mdit2416@gmail.com",
  "nobuo.2.17.93@gmail.com",
  "to11mo28ya@gmail.com",
  "var-s.no.1@comet.ocn.ne.jp",
];

export function isTempTestBookingYmd(ymd: string): boolean {
  return (
    TEMP_TEST_BOOKING_ENABLED &&
    ymd >= TEMP_TEST_BOOKING_START_YMD &&
    ymd <= TEMP_TEST_BOOKING_END_YMD
  );
}

/** ログイン本人のメールで判定する。サーバー側だけで使う */
export function canUseTempTestBooking(email: string | null | undefined): boolean {
  if (!TEMP_TEST_BOOKING_ENABLED) return false;
  return TEMP_TEST_BOOKING_EMAILS.includes((email || "").trim().toLowerCase());
}

/** 開催区分ボタンに足すテスト枠。過ぎた日は出さない */
export function tempTestBookingWindows(todayYmd: string): BookingWindow[] {
  if (!TEMP_TEST_BOOKING_ENABLED) return [];
  const windows: BookingWindow[] = [
    {
      year: 2026,
      month: 12,
      half: "second",
      label: "2026年12月（テスト用）",
      lectureStart: TEMP_TEST_BOOKING_START_YMD,
      lectureEnd: "2026-12-31",
      bookingStart: TEMP_TEST_BOOKING_START_YMD,
      bookingEnd: "2026-12-31",
      viewerPublishAt: "",
    },
    {
      year: 2027,
      month: 1,
      half: "first",
      label: "2027年1月前半（テスト用）",
      lectureStart: "2027-01-01",
      lectureEnd: TEMP_TEST_BOOKING_END_YMD,
      bookingStart: TEMP_TEST_BOOKING_START_YMD,
      bookingEnd: TEMP_TEST_BOOKING_END_YMD,
      viewerPublishAt: "",
    },
  ];
  return windows
    .filter((item) => item.lectureEnd >= todayYmd)
    .map((item) => ({
      ...item,
      lectureStart: item.lectureStart < todayYmd ? todayYmd : item.lectureStart,
    }));
}
