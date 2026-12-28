import { formatInTimeZone } from "date-fns-tz";
import { ja } from "date-fns/locale";
import { ACADEMY_TZ, LECTURE_HOURS, jstLectureAt } from "@/lib/academy-schedule";

export const JAN_LAUNCH_CAMPAIGN = "2027-01";
export const JAN_LAUNCH_MAX = 5;
export const JAN_LAUNCH_YMDS = [
  "2027-01-16",
  "2027-01-20",
  "2027-01-21",
  "2027-01-22",
  "2027-01-23",
  "2027-01-27",
  "2027-01-28",
  "2027-01-29",
  "2027-01-30",
] as const;
export const JAN_LAUNCH_HOURS = LECTURE_HOURS;

export type JanLaunchYmd = (typeof JAN_LAUNCH_YMDS)[number];

export function isJanLaunchYmd(value: string): value is JanLaunchYmd {
  return (JAN_LAUNCH_YMDS as readonly string[]).includes(value);
}

export function janLaunchAt(ymd: string, hour: number): Date {
  return jstLectureAt(ymd, hour);
}

export function formatJanDay(ymd: string): string {
  return formatInTimeZone(jstLectureAt(ymd, 18), ACADEMY_TZ, "M月d日（E）", {
    locale: ja,
  });
}

export function formatJanSlot(ymd: string, hour: number): string {
  return `${formatJanDay(ymd)} ${hour}時〜`;
}

export function janInviteMessage(name: string | null, url: string): string {
  const who = name?.trim() ? `${name.trim()}さん\n\n` : "";
  return (
    `${who}1月のVアカデミー ライブ講習の日程調整です。\n` +
    `ご都合のよい日時を、1つ選んでください。\n\n` +
    `${url}`
  );
}

export function appOrigin(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "https://vars-camp.vercel.app").replace(
    /\/$/,
    ""
  );
}

export function janInviteUrl(token: string): string {
  return `${appOrigin()}/invite/jan/${token}`;
}
