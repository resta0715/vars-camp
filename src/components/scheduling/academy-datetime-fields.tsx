"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  LECTURE_HOURS,
  WEEKDAY_JA,
  formatYmdJa,
  isOpenWeekday,
  instructorSimultaneousLimitShort,
  openBookingWindows,
  weekdayClosedMessage,
  type BookingWindow,
  type LectureHour,
  type OccupiedSlotPublic,
} from "@/lib/academy-schedule";
import type { ScheduleDayStatus } from "@/lib/instructor-schedule-days";

function windowKey(item: Pick<BookingWindow, "year" | "month" | "half">) {
  return `${item.year}-${item.month}-${item.half}`;
}

function occupiedLabel(slot: OccupiedSlotPublic): string {
  const parts = [slot.categoryName, slot.title].filter(Boolean);
  if (parts.length > 0) return parts.join(" / ");
  return slot.isOwn ? "自分の予約" : "予約あり";
}

function occupiedShort(slot: OccupiedSlotPublic): string {
  if (slot.categoryName) return slot.categoryName;
  if (slot.title) return slot.title;
  return slot.isOwn ? "自分" : "済";
}

export function AcademyDateTimeFields({
  lectureDate,
  lectureHour,
  categoryId,
  minorSlugs = [],
  instructorId,
  durationMinutes = 60,
  skipCategory = false,
  showJanLaunchNote = true,
  onDateChange,
  onHourChange,
}: {
  lectureDate: string;
  lectureHour: LectureHour | "";
  categoryId: string;
  minorSlugs?: string[];
  instructorId?: string;
  durationMinutes?: number;
  skipCategory?: boolean;
  showJanLaunchNote?: boolean;
  onDateChange: (value: string) => void;
  onHourChange: (value: LectureHour | "") => void;
}) {
  const minorKey = minorSlugs.join(",");
  const [windows, setWindows] = useState<BookingWindow[]>(() => openBookingWindows());
  const [selectedKey, setSelectedKey] = useState("");
  const [days, setDays] = useState<ScheduleDayStatus[] | null>(null);
  const [loadingDays, setLoadingDays] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showManual, setShowManual] = useState(false);

  const selectedWindow = windows.find((item) => windowKey(item) === selectedKey) || null;

  // 開催区分はサーバーの判定に合わせる（アカウント限定のテスト枠を含む）
  useEffect(() => {
    const params = new URLSearchParams({ windowsOnly: "1" });
    if (instructorId) params.set("instructorId", instructorId);
    let active = true;
    fetch(`/api/instructor/schedule-options?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (active && Array.isArray(data.windows)) setWindows(data.windows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [instructorId]);

  useEffect(() => {
    if (!lectureDate || selectedKey) return;
    const match = windows.find(
      (item) => lectureDate >= item.lectureStart && lectureDate <= item.lectureEnd
    );
    if (match) setSelectedKey(windowKey(match));
  }, [lectureDate, selectedKey, windows]);

  useEffect(() => {
    if (!selectedWindow) {
      setDays(null);
      setLoadError(null);
      setLoadingDays(false);
      return;
    }
    const params = new URLSearchParams({
      from: selectedWindow.lectureStart,
      to: selectedWindow.lectureEnd,
      durationMinutes: String(durationMinutes || 60),
    });
    if (categoryId) params.set("categoryId", categoryId);
    if (minorSlugs.length > 0) params.set("minorSlugs", minorSlugs.join(","));
    if (instructorId) params.set("instructorId", instructorId);
    if (skipCategory) params.set("skipCategory", "1");
    let active = true;
    setLoadingDays(true);
    setLoadError(null);
    fetch(`/api/instructor/schedule-options?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.error) {
          setLoadError(data.error);
          setDays(null);
          return;
        }
        setDays(data.days || []);
      })
      .catch(() => {
        if (active) {
          setLoadError("枠の読み込みに失敗しました");
          setDays(null);
        }
      })
      .finally(() => {
        if (active) setLoadingDays(false);
      });
    return () => {
      active = false;
    };
  }, [
    selectedWindow?.lectureStart,
    selectedWindow?.lectureEnd,
    categoryId,
    minorKey,
    instructorId,
    durationMinutes,
    skipCategory,
  ]);

  const selectedDay = days?.find((day) => day.ymd === lectureDate) || null;

  useEffect(() => {
    if (!lectureHour || !days || !lectureDate) return;
    const day = days.find((item) => item.ymd === lectureDate);
    if (!day) return;
    const hour = day.hours.find((item) => item.hour === lectureHour);
    if (hour && !hour.available) onHourChange("");
    // onHourChange は親のインライン関数のため依存に入れない
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, lectureDate, lectureHour]);

  const cells = useMemo(() => {
    if (!days || days.length === 0) return [];
    const pad = days[0].weekday;
    const list: (ScheduleDayStatus | null)[] = Array.from({ length: pad }, () => null);
    list.push(...days);
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [days]);

  const nearbyOccupied = useMemo(() => {
    if (!days) return [];
    return days.flatMap((day) =>
      day.occupied.map((slot) => ({
        ymd: day.ymd,
        similar: Boolean(
          (minorSlugs.length > 0 && day.similarCategory) ||
            (categoryId && slot.categoryId === categoryId)
        ),
        slot,
      }))
    );
  }, [days, categoryId, minorSlugs]);

  const pickWindow = (item: BookingWindow) => {
    const key = windowKey(item);
    setSelectedKey(key);
    if (lectureDate && (lectureDate < item.lectureStart || lectureDate > item.lectureEnd)) {
      onDateChange("");
      onHourChange("");
    }
  };

  const pickDay = (day: ScheduleDayStatus) => {
    if (!day.openWeekday) return;
    onDateChange(day.ymd);
    if (lectureHour) {
      const hour = day.hours.find((item) => item.hour === lectureHour);
      if (!hour?.available) onHourChange("");
    }
  };

  const pickHour = (hour: LectureHour) => {
    if (lectureHour === hour) {
      onHourChange("");
      return;
    }
    onHourChange(hour);
  };

  const handleManualDate = (value: string) => {
    onDateChange(value);
    onHourChange("");
    if (!value) return;
    const match = windows.find(
      (item) => value >= item.lectureStart && value <= item.lectureEnd
    );
    if (match) setSelectedKey(windowKey(match));
  };

  return (
    <div className="space-y-4">
      {showJanLaunchNote && (
        <p className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs leading-relaxed text-gray-700">
          2027年1月16日〜30日は、ログインなしの
          <Link href="/reserve/jan" className="mx-1 font-medium text-brand-700 underline">
            本予約
          </Link>
          です。先着で1日1枠。1人入った日は、18時・19時・20時のどれも締まります。
        </p>
      )}
      {windows.length > 0 ? (
        <div className="rounded-lg border border-brand-100 bg-brand-50 px-3 py-3 text-xs text-brand-900">
          <p className="font-semibold">開催区分を選ぶ</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {windows.map((item) => {
              const selected = windowKey(item) === selectedKey;
              return (
                <button
                  key={windowKey(item)}
                  type="button"
                  onClick={() => pickWindow(item)}
                  className={cn(
                    "min-h-11 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors",
                    selected
                      ? "border-brand-500 bg-white text-brand-800 shadow-sm"
                      : "border-brand-200 bg-white/70 text-brand-900 hover:border-brand-400"
                  )}
                >
                  {item.label}
                  <span className="mt-0.5 block text-[11px] font-normal text-brand-700">
                    {item.lectureStart.replace(/^\d{4}-/, "").replace("-", "/")}〜
                    {item.lectureEnd.replace(/^\d{4}-/, "").replace("-", "/")}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-brand-800">
            講習日は水〜土。開始は18時・19時・20時。同じ日に同じ小カテゴリは取れません。大カテゴリが同じでも構いません。申請だけでは開催は確定しません。
            <Link href="/terms/instructor" className="ml-1 underline" target="_blank">
              講師ルール
            </Link>
          </p>
        </div>
      ) : (
        <p className="text-xs text-amber-800">
          現在、講師予約の受付期間外です。受付は、視聴者へ案内する日の3ヶ月前から前日までです。詳細は
          <Link href="/terms/instructor" className="mx-1 underline" target="_blank">
            講師向け利用ガイド
          </Link>
          を確認してください。
        </p>
      )}

      {!selectedWindow ? (
        windows.length > 0 && (
          <p className="rounded-lg border border-dashed border-gray-200 bg-white px-3 py-4 text-sm text-gray-600">
            開催区分を選んでください
          </p>
        )
      ) : (
        <div className="space-y-3">
          <div>
            <p className="mb-1.5 text-sm font-medium text-gray-700">開催日を枠から選ぶ</p>
            {loadingDays && (
              <p className="text-xs text-gray-500">枠を読み込み中...</p>
            )}
            {loadError && <p className="text-xs text-red-600">{loadError}</p>}
            {days && (
              <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                <div className="grid grid-cols-7 border-b border-gray-100 bg-gray-50 text-center text-[11px] font-medium text-gray-500">
                  {WEEKDAY_JA.map((label) => (
                    <div key={label} className="px-1 py-2">
                      {label}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {cells.map((day, index) => {
                    if (!day) {
                      return <div key={`empty-${index}`} className="min-h-[4.75rem] bg-gray-50/60" />;
                    }
                    const selected = lectureDate === day.ymd;
                    const closed = !day.openWeekday;
                    return (
                      <button
                        key={day.ymd}
                        type="button"
                        disabled={closed}
                        onClick={() => pickDay(day)}
                        className={cn(
                          "min-h-[4.75rem] border-b border-r border-gray-100 px-1 py-1.5 text-left align-top transition-colors",
                          index % 7 === 0 && "border-l-0",
                          closed && "cursor-not-allowed bg-gray-50 text-gray-400",
                          !closed && "hover:bg-brand-50/60",
                          selected && "bg-brand-50 ring-1 ring-inset ring-brand-500",
                          day.similarCategory && !selected && "bg-amber-50"
                        )}
                      >
                        <span
                          className={cn(
                            "block text-sm font-semibold",
                            closed ? "text-gray-400" : "text-gray-900"
                          )}
                        >
                          {Number(day.ymd.slice(-2))}
                        </span>
                        <span className="mt-0.5 flex flex-col gap-0.5">
                          {LECTURE_HOURS.map((hour) => {
                            const info = day.hours.find((item) => item.hour === hour);
                            const occ = info?.occupied;
                            const booked =
                              Boolean(occ) ||
                              info?.shortReason === "この日は予約済み" ||
                              info?.shortReason === "この時刻は予約済み";
                            return (
                              <span
                                key={hour}
                                className={cn(
                                  "block truncate text-[10px] leading-tight",
                                  occ
                                    ? day.similarCategory && occ.categoryId === categoryId
                                      ? "font-medium text-amber-800"
                                      : "text-gray-700"
                                    : booked
                                      ? "text-gray-600"
                                      : closed
                                        ? "text-gray-300"
                                        : "text-gray-400"
                                )}
                              >
                                {hour} {occ ? occupiedShort(occ) : booked ? "済" : closed ? "" : "·"}
                              </span>
                            );
                          })}
                        </span>
                        {day.similarCategory && (
                          <span className="mt-0.5 block text-[10px] font-medium text-amber-800">
                            同カテ
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <p className="mt-1.5 text-[11px] text-gray-500">
              水〜土だけ選べます。日・月・火は表示のみ。18 / 19 / 20 の数字の横は、入っている講座のカテゴリーです（講師名は出しません）。
            </p>
          </div>

          {lectureDate && (
            <div>
              <p className="mb-1.5 text-sm font-medium text-gray-700">
                {formatYmdJa(lectureDate)}の開始時刻
              </p>
              {!isOpenWeekday(lectureDate) ? (
                <p className="text-xs text-red-600">{weekdayClosedMessage(lectureDate)}</p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {LECTURE_HOURS.map((hour) => {
                    const info = selectedDay?.hours.find((item) => item.hour === hour);
                    const occupied = info?.occupied ?? null;
                    const disabled = Boolean(info && !info.available);
                    const selected = lectureHour === hour;
                    return (
                      <button
                        key={hour}
                        type="button"
                        disabled={disabled}
                        onClick={() => pickHour(hour)}
                        className={cn(
                          "min-h-11 rounded-lg border px-3 py-2.5 text-left transition-colors",
                          selected
                            ? "border-brand-500 bg-brand-50 text-brand-800"
                            : disabled
                              ? "cursor-not-allowed border-gray-100 bg-gray-50 text-gray-500"
                              : "border-gray-200 text-gray-800 hover:border-gray-300"
                        )}
                      >
                        <span className="block text-sm font-semibold">{hour}時</span>
                        {occupied ? (
                          <span className="mt-0.5 block text-xs leading-snug">
                            {occupied.isOwn ? "自分 · " : ""}
                            {occupiedLabel(occupied)}
                          </span>
                        ) : disabled ? (
                          <span className="mt-0.5 block text-xs">
                            {info?.shortReason || "選べません"}
                          </span>
                        ) : (
                          <span className="mt-0.5 block text-xs text-gray-500">空き</span>
                        )}
                        {disabled && occupied && info?.shortReason && (
                          <span className="mt-0.5 block text-[11px] text-gray-500">
                            {info.shortReason}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {selectedDay?.booking && (
            <p className="text-xs text-gray-500">
              この日の講師予約受付は {selectedDay.booking.start} 〜 {selectedDay.booking.end}
              {selectedDay.booking.open ? "（受付中）" : "（期間外）"}。
              {selectedDay.viewerPublishAt && ` 視聴者への公開は ${selectedDay.viewerPublishAt} から。`}
              {selectedDay.platformLimit != null &&
                ` この半月の全体枠は ${selectedDay.platformUsed ?? 0}/${selectedDay.platformLimit}本。`}
            </p>
          )}

          {nearbyOccupied.length > 0 && (
            <div className="rounded-lg border border-gray-200 bg-white px-3 py-2.5">
              <p className="text-xs font-semibold text-gray-700">
                この区分に入っている講座（講師名は出しません）
              </p>
              <ul className="mt-1.5 space-y-1">
                {nearbyOccupied.map(({ ymd, similar, slot }) => (
                  <li
                    key={`${ymd}-${slot.hour}-${slot.kind}-${slot.title || "hold"}`}
                    className={cn("text-xs text-gray-700", similar && "font-medium text-amber-800")}
                  >
                    {formatYmdJa(ymd)} {slot.hour}時
                    {similar ? " · 同カテ" : ""}
                    {" · "}
                    {occupiedLabel(slot)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {minorSlugs.length === 0 && !categoryId && !skipCategory && (
            <p className="text-xs text-amber-800">
              小カテゴリを選ぶと、同じ日に同じ小カテゴリが入っているかが分かり、取れる枠も確定します。
            </p>
          )}
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={() => setShowManual((prev) => !prev)}
          className="text-xs text-gray-500 underline"
        >
          {showManual ? "日付の手入力を閉じる" : "日付を直接入力する"}
        </button>
        {showManual && (
          <div className="mt-2 max-w-xs">
            <label className="mb-1.5 block text-sm font-medium text-gray-700">開催日</label>
            <Input
              type="date"
              value={lectureDate}
              onChange={(e) => handleManualDate(e.target.value)}
            />
            {lectureDate && !isOpenWeekday(lectureDate) && (
              <p className="mt-1.5 text-xs text-red-600">{weekdayClosedMessage(lectureDate)}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
