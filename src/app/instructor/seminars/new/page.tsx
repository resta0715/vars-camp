"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save, AlertTriangle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
import { requestZoomMeeting } from "@/lib/zoom-auto-meeting";
import { AcademyDateTimeFields } from "@/components/scheduling/academy-datetime-fields";
import { CategoryPicker } from "@/components/seminars/category-picker";
import { TermsConsent } from "@/components/legal/terms-consent";
import { instructorSimultaneousConsent, jstLectureAt, type LectureHour } from "@/lib/academy-schedule";
import {
  findScheduleConflict,
  isWithinAvailability,
  describeAvailability,
  type ScheduledSeminarLite,
} from "@/lib/scheduling";
import {
  validateCategorySelection,
  type CategorySelection,
} from "@/lib/seminar-taxonomy";
import type { InstructorAvailability } from "@/types/database";

const DURATION_MINUTES = 60;

export default function NewSeminarPage() {
  const router = useRouter();
  const [slots, setSlots] = useState<InstructorAvailability[]>([]);
  const [mySeminars, setMySeminars] = useState<ScheduledSeminarLite[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    lecture_date: "",
    lecture_hour: "" as LectureHour | "",
  });
  const [categories, setCategories] = useState<CategorySelection>({
    majorSlugs: [],
    minorSlugs: [],
    otherText: "",
  });

  useEffect(() => {
    const supabase = createClient();

    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/auth/login?redirect=/instructor/seminars/new");
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      if (!profile || !["instructor", "admin"].includes(profile.role)) {
        router.replace("/api/auth/adopt-instructor?redirect=/instructor/seminars/new");
        return;
      }
      const [{ data: availability }, { data: seminars }] = await Promise.all([
        supabase.from("instructor_availability").select("*").eq("instructor_id", user.id),
        supabase
          .from("seminars")
          .select("id, title, scheduled_at, duration_minutes")
          .eq("instructor_id", user.id)
          .not("scheduled_at", "is", null),
      ]);
      if (availability) setSlots(availability as InstructorAvailability[]);
      if (seminars) setMySeminars(seminars as ScheduledSeminarLite[]);
    })();
  }, [router]);

  const handleSubmit = async (e: React.FormEvent, publish: boolean) => {
    e.preventDefault();
    setError(null);

    if (!agreed) {
      setError("講師向け規約・利用ガイドに同意してください");
      return;
    }
    const categoryError = validateCategorySelection(categories);
    if (categoryError) {
      setError(categoryError);
      return;
    }
    if (!form.lecture_date || !form.lecture_hour) {
      setError("開催日と開始時刻（18時・19時・20時）を選んでください");
      return;
    }

    const scheduledAtIso = jstLectureAt(form.lecture_date, form.lecture_hour).toISOString();

    if (!isWithinAvailability(scheduledAtIso, DURATION_MINUTES, slots)) {
      setError(
        "選択した日時は、公開枠（未設定時は水〜土 18:00〜21:00）の範囲外です。公開枠の画面で確認してください。"
      );
      return;
    }
    const conflict = findScheduleConflict(
      scheduledAtIso,
      DURATION_MINUTES,
      mySeminars,
      []
    );
    if (conflict?.type === "seminar") {
      const when = conflict.item.scheduled_at
        ? new Date(conflict.item.scheduled_at).toLocaleString("ja-JP")
        : "";
      setError(`この時間帯は既存の研修「${conflict.item.title}」（${when}）と重複しています。`);
      return;
    }

    setSaving(true);

    let zoomMeetingId: string | null = null;
    let zoomPasscode: string | null = null;
    const created = await requestZoomMeeting({
      topic: form.title,
      startTime: scheduledAtIso,
      durationMinutes: DURATION_MINUTES,
    });
    if (created.ok) {
      zoomMeetingId = created.meetingId;
      zoomPasscode = created.passcode || null;
    } else if (created.configured) {
      setError(`${created.error} もう一度保存してください。続く場合は事務局へ連絡してください。`);
      setSaving(false);
      return;
    }

    const response = await fetch("/api/instructor/seminars", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.title,
        description: form.description,
        seminar_type: "realtime",
        major_slugs: categories.majorSlugs,
        minor_slugs: categories.minorSlugs,
        category_other_text: categories.otherText,
        lecture_date: form.lecture_date || null,
        lecture_hour: form.lecture_hour || null,
        duration_minutes: DURATION_MINUTES,
        zoom_meeting_id: zoomMeetingId,
        zoom_passcode: zoomPasscode,
        is_published: publish,
        agreed_to_instructor_terms: true,
      }),
    });
    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      setError(result.error || "保存に失敗しました");
      setSaving(false);
      return;
    }

    router.push("/instructor");
    router.refresh();
  };

  const update = (key: string, value: string | LectureHour) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="flex-1 bg-gray-50">
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Link
          href="/instructor"
          className="mb-6 inline-flex items-center text-sm text-gray-500 hover:text-gray-700"
        >
          <ArrowLeft className="mr-1 h-4 w-4" />
          講師パネルに戻る
        </Link>

        <h1 className="mb-2 text-2xl font-bold text-gray-900">
          講習を申請する
        </h1>
        <p className="mb-8 text-sm text-gray-600">
          カテゴリと日時、タイトルを入れて申請します。Zoomは自動で用意されます。事務局が承認すると開催が確定します。申請しただけでは確定しません。
        </p>

        <form className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">講習の内容</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  タイトル *
                </label>
                <Input
                  required
                  value={form.title}
                  onChange={(e) => update("title", e.target.value)}
                  placeholder="例: 売上2倍を実現する集客戦略"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  内容・説明
                </label>
                <textarea
                  value={form.description}
                  onChange={(e) => update("description", e.target.value)}
                  rows={4}
                  className="flex w-full rounded-md border border-gray-200 bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-500"
                  placeholder="講習の内容、対象者、得られることを書いてください"
                />
              </div>

              <CategoryPicker
                value={categories}
                onChange={(next) => {
                  setCategories(next);
                  setForm((prev) => ({ ...prev, lecture_date: "", lecture_hour: "" }));
                }}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">日程</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {categories.minorSlugs.length === 0 ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-900">
                  先に大カテゴリと小カテゴリを選んでください。同じ日に同じ小カテゴリは取れません。大カテゴリが同じでも構いません。
                </p>
              ) : (
                <AcademyDateTimeFields
                  lectureDate={form.lecture_date}
                  lectureHour={form.lecture_hour}
                  categoryId=""
                  minorSlugs={categories.minorSlugs}
                  durationMinutes={DURATION_MINUTES}
                  showJanLaunchNote={false}
                  onDateChange={(value) => update("lecture_date", value)}
                  onHourChange={(value) => update("lecture_hour", value)}
                />
              )}

              <div className="rounded-lg border border-gray-200 bg-white p-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                  <Clock className="h-3.5 w-3.5" />
                  公開枠
                </p>
                {slots.length === 0 && (
                  <p className="mt-1 text-xs text-gray-600">
                    未設定のため、水〜土 18:00〜21:00 が初期値です。曜日を絞るときだけ変更してください。
                  </p>
                )}
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {describeAvailability(slots).map((label, i) => (
                    <li key={i}>
                      <Badge variant="secondary">{label}</Badge>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/instructor/availability"
                  className="mt-2 inline-block text-xs text-brand-600 hover:underline"
                >
                  公開枠を確認する →
                </Link>
              </div>
            </CardContent>
          </Card>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <TermsConsent
            checked={agreed}
            onChange={setAgreed}
            href="/terms/instructor"
            label="講師向け規約・利用ガイド"
            description={instructorSimultaneousConsent()}
          />

          <div className="flex gap-3 justify-end pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={(e) => handleSubmit(e, false)}
              disabled={saving || !form.title || !agreed}
            >
              下書き保存
            </Button>
            <Button
              type="button"
              onClick={(e) => handleSubmit(e, true)}
              disabled={saving || !form.title || !agreed}
            >
              <Save className="mr-1.5 h-4 w-4" />
              {saving ? "保存中..." : "申請する"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
