"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save, Video, MapPin, Play, AlertTriangle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { SINGLE_SESSION_PRICE_YEN } from "@/lib/pricing";
import { requestZoomMeeting } from "@/lib/zoom-auto-meeting";
import { AcademyDateTimeFields } from "@/components/scheduling/academy-datetime-fields";
import { CategoryPicker } from "@/components/seminars/category-picker";
import { TermsConsent } from "@/components/legal/terms-consent";
import { jstLectureAt, type LectureHour } from "@/lib/academy-schedule";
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
import type { Profile, InstructorAvailability } from "@/types/database";

const seminarTypes = [
  { value: "realtime", label: "ライブ研修", description: "Zoomでリアルタイム", icon: Video },
  { value: "ondemand", label: "オンデマンド", description: "録画動画を配信", icon: Play },
  { value: "in_person", label: "会場開催", description: "対面開催", icon: MapPin },
];

export default function AdminNewSeminarPage() {
  const router = useRouter();
  const [instructors, setInstructors] = useState<Profile[]>([]);
  const [slots, setSlots] = useState<InstructorAvailability[]>([]);
  const [instructorSeminars, setInstructorSeminars] = useState<ScheduledSeminarLite[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoomAuto, setZoomAuto] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [form, setForm] = useState({
    instructor_id: "",
    title: "",
    description: "",
    seminar_type: "realtime",
    lecture_date: "",
    lecture_hour: "" as LectureHour | "",
    duration_minutes: 60,
    capacity: "",
    location: "",
    zoom_meeting_id: "",
    zoom_passcode: "",
    recording_url: "",
    price: SINGLE_SESSION_PRICE_YEN,
    tags: "",
  });
  const [categories, setCategories] = useState<CategorySelection>({
    majorSlugs: [],
    minorSlugs: [],
    otherText: "",
  });

  useEffect(() => {
    fetch("/api/zoom/meetings")
      .then((r) => r.json())
      .then((d) => setZoomAuto(!!d.configured))
      .catch(() => {});

    const supabase = createClient();
    supabase.from("profiles").select("*").in("role", ["instructor", "admin"]).order("full_name").then(({ data }) => {
      if (data) setInstructors(data);
    });
  }, []);

  useEffect(() => {
    if (!form.instructor_id) {
      setSlots([]);
      setInstructorSeminars([]);
      return;
    }
    const supabase = createClient();
    (async () => {
      const [{ data: availability }, { data: seminars }] = await Promise.all([
        supabase.from("instructor_availability").select("*").eq("instructor_id", form.instructor_id),
        supabase
          .from("seminars")
          .select("id, title, scheduled_at, duration_minutes")
          .eq("instructor_id", form.instructor_id)
          .not("scheduled_at", "is", null),
      ]);
      setSlots((availability as InstructorAvailability[]) || []);
      setInstructorSeminars((seminars as ScheduledSeminarLite[]) || []);
    })();
  }, [form.instructor_id]);

  const handleSubmit = async (publish: boolean) => {
    setError(null);
    if (!form.title || !form.instructor_id) {
      alert("タイトルと講師は必須です");
      return;
    }
    if (!agreed) {
      setError("講師向け規約・利用ガイドに同意してください");
      return;
    }
    const categoryError = validateCategorySelection(categories);
    if (categoryError) {
      setError(categoryError);
      return;
    }

    const scheduledAtIso =
      form.seminar_type !== "ondemand" && form.lecture_date && form.lecture_hour
        ? jstLectureAt(form.lecture_date, form.lecture_hour).toISOString()
        : "";

    if (form.seminar_type !== "ondemand" && form.lecture_date) {
      if (!form.lecture_hour) {
        setError("開始時刻（18時・19時・20時）を選んでください");
        return;
      }
      if (!isWithinAvailability(scheduledAtIso, form.duration_minutes, slots)) {
        setError("選択した日時は、この講師の公開枠の範囲外です。公開枠内で設定してください。");
        return;
      }
      const conflict = findScheduleConflict(
        scheduledAtIso,
        form.duration_minutes,
        instructorSeminars,
        []
      );
      if (conflict?.type === "seminar") {
        const when = conflict.item.scheduled_at
          ? new Date(conflict.item.scheduled_at).toLocaleString("ja-JP")
          : "";
        setError(`この時間帯は、この講師の既存研修「${conflict.item.title}」（${when}）と重複しています。`);
        return;
      }
    }

    setSaving(true);

    let zoomMeetingId = form.zoom_meeting_id || null;
    let zoomPasscode = form.zoom_passcode || null;
    if (form.seminar_type === "realtime" && !zoomMeetingId) {
      const created = await requestZoomMeeting({
        topic: form.title,
        startTime: scheduledAtIso,
        durationMinutes: form.duration_minutes,
        instructorId: form.instructor_id,
      });
      if (created.ok) {
        zoomMeetingId = created.meetingId;
        zoomPasscode = created.passcode || null;
      } else if (created.configured) {
        setError(
          `${created.error} 下のミーティングIDを入力するか、もう一度保存してください。`
        );
        setSaving(false);
        return;
      }
    }

    const response = await fetch("/api/instructor/seminars", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        instructor_id: form.instructor_id,
        title: form.title,
        description: form.description,
        seminar_type: form.seminar_type,
        major_slugs: categories.majorSlugs,
        minor_slugs: categories.minorSlugs,
        category_other_text: categories.otherText,
        lecture_date: form.lecture_date || null,
        lecture_hour: form.lecture_hour || null,
        duration_minutes: form.duration_minutes,
        capacity: form.capacity ? parseInt(form.capacity) : null,
        location: form.location || null,
        zoom_meeting_id: zoomMeetingId,
        zoom_passcode: zoomPasscode,
        recording_url: form.recording_url || null,
        price: form.price,
        tags: form.tags ? form.tags.split(",").map((t) => t.trim()) : [],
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

    router.push("/admin/seminars");
    router.refresh();
  };

  const update = (key: string, value: any) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <div>
      <Link href="/admin/seminars" className="mb-6 inline-flex items-center text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft className="mr-1 h-4 w-4" />
        研修管理に戻る
      </Link>

      <h1 className="mb-8 text-2xl font-bold text-gray-900">研修を追加</h1>

      <div className="max-w-3xl space-y-6">
        {/* Type */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">研修タイプ</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-3">
              {seminarTypes.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => update("seminar_type", type.value)}
                  className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all ${
                    form.seminar_type === type.value
                      ? "border-brand-500 bg-brand-50"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <type.icon className={`h-6 w-6 ${form.seminar_type === type.value ? "text-brand-600" : "text-gray-400"}`} />
                  <span className="text-sm font-medium">{type.label}</span>
                  <span className="text-[11px] text-gray-500">{type.description}</span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Instructor + Basic */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">基本情報</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">講師 *</label>
              <select
                value={form.instructor_id}
                onChange={(e) => update("instructor_id", e.target.value)}
                className="flex h-9 w-full rounded-md border border-gray-200 bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-500"
              >
                <option value="">講師を選択</option>
                {instructors.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.full_name || inst.email} ({inst.role})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">タイトル *</label>
              <Input value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="研修タイトル" />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">内容・説明</label>
              <textarea
                value={form.description}
                onChange={(e) => update("description", e.target.value)}
                rows={5}
                className="flex w-full rounded-md border border-gray-200 bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-500"
                placeholder="研修の内容を記入"
              />
            </div>
            <CategoryPicker value={categories} onChange={setCategories} />
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">タグ（カンマ区切り）</label>
              <Input value={form.tags} onChange={(e) => update("tags", e.target.value)} placeholder="初心者向け, 経営者" />
            </div>
          </CardContent>
        </Card>

        {/* Schedule */}
        {form.seminar_type !== "ondemand" && (
          <Card>
            <CardHeader><CardTitle className="text-base">日程</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <AcademyDateTimeFields
                lectureDate={form.lecture_date}
                lectureHour={form.lecture_hour}
                categoryId=""
                minorSlugs={categories.minorSlugs}
                instructorId={form.instructor_id}
                durationMinutes={form.duration_minutes}
                onDateChange={(value) => update("lecture_date", value)}
                onHourChange={(value) => update("lecture_hour", value)}
              />
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">研修時間（分）</label>
                <Input type="number" min={15} step={15} value={form.duration_minutes} onChange={(e) => update("duration_minutes", parseInt(e.target.value))} />
              </div>
              <div className="rounded-lg border border-gray-200 bg-white p-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                    <Clock className="h-3.5 w-3.5" />
                    公開枠は講師の公開枠画面で変更
                  </p>
                  {slots.length === 0 && (
                    <p className="mt-1 text-xs text-brand-800">
                      未設定のため、水〜土 18:00〜21:00 が初期値です。
                    </p>
                  )}
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {describeAvailability(slots).map((label, i) => (
                      <li key={i}>
                        <Badge variant="secondary">{label}</Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              {form.seminar_type === "in_person" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">会場</label>
                    <Input value={form.location} onChange={(e) => update("location", e.target.value)} placeholder="東京都渋谷区..." />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">定員</label>
                    <Input type="number" min={1} value={form.capacity} onChange={(e) => update("capacity", e.target.value)} placeholder="空欄 = 無制限" />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* URL */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">配信・動画設定</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {form.seminar_type === "realtime" && (
              <div className="space-y-3">
                <p className="text-xs text-gray-500">
                  {zoomAuto
                    ? "空欄のまま保存すると Zoom ミーティングを自動作成します。失敗したときは ID を手入力してください。"
                    : "Zoom ミーティングID / パスコードを入力してください。"}
                </p>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">Zoom ミーティングID</label>
                  <Input value={form.zoom_meeting_id} onChange={(e) => update("zoom_meeting_id", e.target.value)} placeholder="123 4567 8901" />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">パスコード（任意）</label>
                  <Input value={form.zoom_passcode} onChange={(e) => update("zoom_passcode", e.target.value)} placeholder="例: 1a2b3c" />
                </div>
                <p className="text-xs text-gray-500">受講者はサイト内で視聴します（生URL非公開）。</p>
                <p className="text-xs text-gray-500">
                  アンケートでアーカイブ「可能」の講師は、この作成時にクラウド自動録画が付きます。終了後、YouTubeの限定公開にして視聴ページへ戻します。
                </p>
              </div>
            )}
            {form.seminar_type === "ondemand" && (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">動画URL（YouTube限定公開 / Vimeo）</label>
                <Input value={form.recording_url} onChange={(e) => update("recording_url", e.target.value)} placeholder="https://youtu.be/..." />
                <p className="mt-1.5 text-xs text-gray-500">YouTubeは「限定公開」でアップロードしてください</p>
              </div>
            )}
            {form.seminar_type === "in_person" && (
              <p className="text-sm text-gray-400">会場開催のため配信設定は不要です</p>
            )}
          </CardContent>
        </Card>

        {/* Price */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">料金</CardTitle>
            <CardDescription>サブスク会員は無料。無料会員向けの単発価格です。標準は {SINGLE_SESSION_PRICE_YEN.toLocaleString()} 円です。</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="max-w-xs">
              <Input type="number" min={0} step={100} value={form.price} onChange={(e) => update("price", parseInt(e.target.value) || 0)} placeholder={`${SINGLE_SESSION_PRICE_YEN} / 0 = 無料`} />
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
        />

        {/* Actions */}
        <div className="flex gap-3 justify-end pt-2 pb-8">
          <Button variant="outline" onClick={() => handleSubmit(false)} disabled={saving || !form.title || !form.instructor_id || !agreed}>
            下書き保存
          </Button>
          <Button onClick={() => handleSubmit(true)} disabled={saving || !form.title || !form.instructor_id || !agreed}>
            <Save className="mr-1.5 h-4 w-4" />
            {saving ? "保存中..." : "公開する"}
          </Button>
        </div>
      </div>
    </div>
  );
}
