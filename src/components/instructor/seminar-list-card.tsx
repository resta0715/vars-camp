import Link from "next/link";
import { format } from "date-fns";
import { Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type SeminarListItem = {
  id: string;
  title: string;
  seminar_type: string;
  scheduled_at: string | null;
  duration_minutes: number;
  capacity: number | null;
  is_published: boolean;
  is_approved: boolean;
  zoom_meeting_id?: string | null;
  zoom_url?: string | null;
  category?: { name?: string | null; color?: string | null } | { name?: string | null; color?: string | null }[] | null;
  bookings?: { count: number }[] | null;
};

function categoryOf(seminar: SeminarListItem) {
  const raw = seminar.category;
  return Array.isArray(raw) ? raw[0] : raw;
}

export function SeminarListCard({
  seminar,
  highlight,
}: {
  seminar: SeminarListItem;
  highlight?: boolean;
}) {
  const category = categoryOf(seminar);
  const bookingCount = seminar.bookings?.[0]?.count || 0;
  const isRealtime = seminar.seminar_type === "realtime";
  const hasMeeting = !!(seminar.zoom_meeting_id || seminar.zoom_url);
  const href = `/instructor/seminars/${seminar.id}`;

  return (
    <Card
      className={
        highlight
          ? "border-[#2D8CFF]/40 shadow-sm ring-1 ring-[#2D8CFF]/20"
          : "hover:shadow-md transition-shadow"
      }
    >
      <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
        <Link href={href} className="flex min-w-0 flex-1 items-center gap-4">
          <div
            className="flex h-14 w-14 flex-shrink-0 flex-col items-center justify-center rounded-lg text-white text-xs font-bold"
            style={{ backgroundColor: category?.color || "#9333ea" }}
          >
            {seminar.scheduled_at && (
              <>
                <span>{format(new Date(seminar.scheduled_at), "M/d")}</span>
                <span className="text-[10px] opacity-80">
                  {format(new Date(seminar.scheduled_at), "HH:mm")}
                </span>
              </>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate font-semibold text-gray-900">{seminar.title}</h3>
              {isRealtime && <Badge variant="realtime">ライブ</Badge>}
              {!seminar.is_published && <Badge variant="secondary">非公開</Badge>}
              {!seminar.is_approved && seminar.is_published && (
                <Badge variant="outline">承認待ち</Badge>
              )}
              {isRealtime && !hasMeeting && (
                <Badge variant="outline">初回開始時に配信ルーム作成</Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-gray-500">
              {category?.name} ・ {seminar.duration_minutes}分 ・ 予約 {bookingCount}名
              {seminar.capacity && ` / ${seminar.capacity}名`}
            </p>
          </div>
        </Link>
        {isRealtime && (
          <Button asChild className="w-full bg-[#2D8CFF] text-white hover:bg-[#2681F2] sm:w-auto">
            <Link href={href}>
              <Video className="mr-1.5 h-4 w-4" />
              配信を開始する
            </Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
