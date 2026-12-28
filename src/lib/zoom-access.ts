import { isVisibleToViewers } from "@/lib/academy-schedule";

type SeminarVisibility = {
  seminar_type?: string | null;
  scheduled_at?: string | null;
  is_published?: boolean | null;
  is_approved?: boolean | null;
};

/**
 * 担当でも管理者でもない講師が、公開済みのライブ講習に参加者として入れるか。
 * ホスト権限・配信ルームの作成は含まない。受講者の予約・サブスク判定とも別。
 */
export function canInstructorJoinAsGuest(
  role: string | null | undefined,
  seminar: SeminarVisibility,
  now = new Date()
): boolean {
  if (role !== "instructor") return false;
  if (seminar.seminar_type !== "realtime") return false;
  return isVisibleToViewers(seminar, now);
}
