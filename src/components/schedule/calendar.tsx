"use client";

import { useState, useMemo } from "react";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
  addMonths,
  subMonths,
  startOfWeek,
  endOfWeek,
} from "date-fns";
import { ja } from "date-fns/locale";
import { formatInTimeZone } from "date-fns-tz";
import { ChevronLeft, ChevronRight, Clock, MapPin, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Seminar, Category } from "@/types/database";
import { InstructorAvatar } from "@/components/instructors/instructor-avatar";
import { publicInstructorName } from "@/lib/instructor-profile-view";
import { viewerSeminarPrice } from "@/lib/pricing";

interface ScheduleCalendarProps {
  seminars: Seminar[];
  categories: Category[];
  userRole: string | null;
  reservedSlots?: { ymd: string; hour: number; title: string }[];
}

const ACADEMY_TZ = "Asia/Tokyo";

function academyClock(value: string) {
  return formatInTimeZone(value, ACADEMY_TZ, "HH:mm");
}

const typeLabels: Record<string, { label: string; variant: "realtime" | "ondemand" | "inperson" }> = {
  realtime: { label: "ライブ", variant: "realtime" },
  ondemand: { label: "オンデマンド", variant: "ondemand" },
  in_person: { label: "会場開催", variant: "inperson" },
};

function firstScheduledDate(
  seminars: Seminar[],
  reservedSlots: { ymd: string }[]
): Date {
  const now = Date.now();
  const liveSeminarStarts: Date[] = [];
  for (const seminar of seminars) {
    if (!seminar.scheduled_at) continue;
    const at = new Date(seminar.scheduled_at);
    if (Number.isNaN(at.getTime())) continue;
    const minutes =
      typeof seminar.duration_minutes === "number" && seminar.duration_minutes > 0
        ? seminar.duration_minutes
        : 60;
    if (at.getTime() + minutes * 60 * 1000 > now) liveSeminarStarts.push(at);
  }
  if (liveSeminarStarts.length > 0) {
    return liveSeminarStarts.sort((a, b) => a.getTime() - b.getTime())[0];
  }
  const reserved: Date[] = [];
  for (const slot of reservedSlots) {
    const at = new Date(`${slot.ymd}T12:00:00+09:00`);
    if (!Number.isNaN(at.getTime())) reserved.push(at);
  }
  const upcoming = reserved
    .filter((at) => at.getTime() >= now - 60 * 60 * 1000)
    .sort((a, b) => a.getTime() - b.getTime());
  return upcoming[0] ?? reserved.sort((a, b) => a.getTime() - b.getTime())[0] ?? new Date();
}

export function ScheduleCalendar({
  seminars,
  categories,
  reservedSlots = [],
}: ScheduleCalendarProps) {
  const [currentMonth, setCurrentMonth] = useState(() =>
    firstScheduledDate(seminars, reservedSlots)
  );
  const [selectedDate, setSelectedDate] = useState<Date | null>(() =>
    firstScheduledDate(seminars, reservedSlots)
  );
  const [filterCategory, setFilterCategory] = useState<string | null>(null);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const filteredSeminars = useMemo(() => {
    if (!filterCategory) return seminars;
    return seminars.filter((s) => (s.major_slugs || []).includes(filterCategory) || s.category_id === filterCategory);
  }, [seminars, filterCategory]);

  const seminarsByDate = useMemo(() => {
    const map = new Map<string, Seminar[]>();
    filteredSeminars.forEach((s) => {
      if (!s.scheduled_at) return;
      const key = format(new Date(s.scheduled_at), "yyyy-MM-dd");
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    });
    return map;
  }, [filteredSeminars]);

  const reservedByDate = useMemo(() => {
    const map = new Map<string, { ymd: string; hour: number; title: string }[]>();
    for (const slot of reservedSlots) {
      const list = map.get(slot.ymd) || [];
      list.push(slot);
      map.set(slot.ymd, list);
    }
    return map;
  }, [reservedSlots]);

  const selectedKey = selectedDate ? format(selectedDate, "yyyy-MM-dd") : "";
  const selectedSeminars = selectedKey ? seminarsByDate.get(selectedKey) || [] : [];
  const selectedReserved = selectedKey ? reservedByDate.get(selectedKey) || [] : [];

  const weekDays = ["月", "火", "水", "木", "金", "土", "日"];

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Calendar */}
      <div className="lg:col-span-2">
        {/* Category Filter */}
        <div className="mb-4 flex flex-wrap gap-2">
          <Button
            variant={filterCategory === null ? "default" : "outline"}
            size="sm"
            onClick={() => setFilterCategory(null)}
          >
            すべて
          </Button>
          {categories.map((cat) => (
            <Button
              key={cat.id}
              variant={filterCategory === cat.id ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterCategory(cat.id === filterCategory ? null : cat.id)}
              style={
                filterCategory === cat.id
                  ? { backgroundColor: cat.color, borderColor: cat.color }
                  : {}
              }
            >
              {cat.name}
            </Button>
          ))}
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <Button variant="ghost" size="icon" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <CardTitle className="text-lg">
              {format(currentMonth, "yyyy年 M月", { locale: ja })}
            </CardTitle>
            <Button variant="ghost" size="icon" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
              <ChevronRight className="h-5 w-5" />
            </Button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-px">
              {weekDays.map((d) => (
                <div key={d} className="py-2 text-center text-xs font-medium text-gray-500">
                  {d}
                </div>
              ))}
              {calendarDays.map((day) => {
                const dateKey = format(day, "yyyy-MM-dd");
                const daySeminars = seminarsByDate.get(dateKey) || [];
                const dayReserved = reservedByDate.get(dateKey) || [];
                const isSelected = selectedDate && isSameDay(day, selectedDate);
                const isCurrentMonth = isSameMonth(day, currentMonth);

                return (
                  <button
                    key={dateKey}
                    onClick={() => setSelectedDate(day)}
                    className={`relative min-h-[72px] rounded-lg p-1.5 text-left transition-colors
                      ${isCurrentMonth ? "hover:bg-gray-50" : "text-gray-300"}
                      ${isSelected ? "bg-brand-50 ring-2 ring-brand-500" : ""}
                      ${isToday(day) ? "bg-brand-50/50" : ""}
                    `}
                  >
                    <span
                      className={`text-xs font-medium
                        ${isToday(day) ? "flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-white" : ""}
                      `}
                    >
                      {format(day, "d")}
                    </span>
                    {daySeminars.length > 0 && (
                      <div className="mt-1 space-y-0.5">
                        {daySeminars.slice(0, 3).map((s) => (
                          <div
                            key={s.id}
                            className="truncate rounded px-1 py-0.5 text-[10px] font-medium text-white"
                            style={{
                              backgroundColor:
                                (s.category as any)?.color || "#9333ea",
                            }}
                          >
                            {academyClock(s.scheduled_at!)} {s.title}
                          </div>
                        ))}
                        {daySeminars.length > 3 && (
                          <div className="text-[10px] text-gray-400 px-1">
                            +{daySeminars.length - 3}件
                          </div>
                        )}
                      </div>
                    )}
                    {daySeminars.length === 0 &&
                      dayReserved.map((slot) => (
                        <div
                          key={slot.hour}
                          className="mt-1 truncate rounded bg-gray-500 px-1 py-0.5 text-[10px] font-medium text-white"
                        >
                          {slot.hour}時 {slot.title || "本予約"}
                        </div>
                      ))}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Selected Day Detail */}
      <div>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {selectedDate
                ? format(selectedDate, "M月d日（E）", { locale: ja })
                : "日付を選択"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {selectedSeminars.length === 0 && selectedReserved.length === 0 ? (
              <p className="text-sm text-gray-400">この日の研修はありません</p>
            ) : (
              <div className="space-y-4">
                {selectedReserved.map((slot) => (
                  <div
                    key={slot.hour}
                    className="rounded-lg border border-gray-100 bg-gray-50 p-4"
                  >
                    <Badge variant="secondary">本予約</Badge>
                    <h3 className="mt-2 text-sm font-semibold text-gray-900">
                      {slot.title || "本予約"}
                    </h3>
                    <p className="mt-2 flex items-center gap-1 text-xs text-gray-500">
                      <Clock className="h-3 w-3" />
                      {slot.hour}時〜
                    </p>
                  </div>
                ))}
                {selectedSeminars.map((s) => {
                  const typeInfo = typeLabels[s.seminar_type];
                  const instructorName = publicInstructorName(
                    (s.instructor as any)?.full_name,
                    (s.instructor as any)?.name_public
                  );
                  return (
                    <a
                      key={s.id}
                      href={`/seminars/${s.id}`}
                      className="block rounded-lg border border-gray-100 p-4 hover:border-brand-200 hover:shadow-sm transition-all"
                    >
                      <div className="flex items-start justify-between">
                        <Badge variant={typeInfo?.variant || "default"}>
                          {typeInfo?.label}
                        </Badge>
                        {viewerSeminarPrice(s.price) === 0 ? (
                          <Badge variant="secondary">無料</Badge>
                        ) : (
                          <span className="text-sm font-semibold text-gray-700">
                            ¥{viewerSeminarPrice(s.price).toLocaleString()}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 font-semibold text-gray-900 text-sm">
                        {s.title}
                      </h3>
                      {s.description ? (
                        <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600">
                          {s.description}
                        </p>
                      ) : null}
                      <div className="mt-2 space-y-1">
                        <div className="flex items-center gap-1 text-xs text-gray-500">
                          <Clock className="h-3 w-3" />
                          {s.scheduled_at && academyClock(s.scheduled_at)}
                          〜 {s.duration_minutes}分
                        </div>
                        {s.seminar_type === "in_person" && s.location && (
                          <div className="flex items-center gap-1 text-xs text-gray-500">
                            <MapPin className="h-3 w-3" />
                            {s.location}
                          </div>
                        )}
                        {s.seminar_type === "realtime" && (
                          <div className="flex items-center gap-1 text-xs text-gray-500">
                            <Video className="h-3 w-3" />
                            Zoom開催
                          </div>
                        )}
                      </div>
                      {instructorName && (
                        <div className="mt-3 flex items-center gap-2 border-t border-gray-100 pt-3 text-sm text-gray-700">
                          <InstructorAvatar
                            name={instructorName}
                            src={(s.instructor as { avatar_url?: string | null } | null)?.avatar_url}
                            className="h-8 w-8"
                            fallbackClassName="text-xs"
                          />
                          <span>講師 {instructorName}</span>
                        </div>
                      )}
                    </a>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
