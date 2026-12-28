import { notFound } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import {
  ArrowLeft,
  Briefcase,
  Calendar,
  ExternalLink,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  UserCircle,
} from "lucide-react";
import { AdminZoomJoin } from "@/components/admin/admin-zoom-join";
import { NamePublicToggle } from "@/components/admin/name-public-toggle";
import { RemoveInstructorButton } from "@/components/admin/remove-instructor-button";
import { InstructorAvatar } from "@/components/instructors/instructor-avatar";
import {
  fetchApprovedApplicationsByEmailSafe,
  mergeAdminInstructor,
} from "@/lib/instructor-profile-view";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ARCHIVE_PERMISSIONS,
  CONTACT_PREFERENCES,
  DELIVERY_PREFERENCES,
  INTEREST_LEVELS,
  LECTURE_FREQUENCIES,
  optionLabel,
  parseIndustryLinksFromProfile,
  QA_PREFERENCES,
  TIME_SLOTS,
} from "@/lib/instructor-application";
import type { Profile, UserRole } from "@/types/database";

export const dynamic = "force-dynamic";

const roleLabels: Record<UserRole, string> = {
  admin: "管理者",
  instructor: "講師",
  subscriber: "サブスク",
  free: "無料",
};

const applicationStatusLabels: Record<string, { label: string; className: string }> = {
  pending: { label: "審査中", className: "bg-amber-100 text-amber-800" },
  approved: { label: "承認済", className: "bg-green-100 text-green-800" },
  rejected: { label: "却下", className: "bg-gray-100 text-gray-600" },
};

const seminarTypeLabels: Record<string, string> = {
  realtime: "ライブ",
  ondemand: "オンデマンド",
  in_person: "会場開催",
};

type SeminarRow = {
  id: string;
  title: string;
  seminar_type: string;
  scheduled_at: string | null;
  duration_minutes: number;
  is_published: boolean;
  is_approved: boolean;
  zoom_url: string | null;
  zoom_meeting_id: string | null;
  zoom_passcode: string | null;
  category: { name: string; color: string } | null;
};

export default async function AdminInstructorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: instructor } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .single();

  if (!instructor) notFound();

  const rawProfile = instructor as Profile;
  const applications = await fetchApprovedApplicationsByEmailSafe(
    [rawProfile.email],
    supabase
  );
  const application = rawProfile.email
    ? applications.get(rawProfile.email.toLowerCase())
    : undefined;
  const profile = mergeAdminInstructor(rawProfile, application);
  const industryLinks = parseIndustryLinksFromProfile(profile);
  const avatarUrl = profile.avatar_url;
  const filledFromApplication =
    !!application &&
    (!rawProfile.strengths || !rawProfile.avatar_url || !rawProfile.salon_location);

  const { data: seminarRows } = await supabase
    .from("seminars")
    .select(
      "id, title, seminar_type, scheduled_at, duration_minutes, is_published, is_approved, zoom_url, zoom_meeting_id, zoom_passcode, category:categories!seminars_category_id_fkey(name, color)"
    )
    .eq("instructor_id", id)
    .order("scheduled_at", { ascending: false });

  const seminars: SeminarRow[] = (seminarRows || []).map((row) => {
    const category = Array.isArray(row.category) ? row.category[0] : row.category;
    return {
      id: row.id,
      title: row.title,
      seminar_type: row.seminar_type,
      scheduled_at: row.scheduled_at,
      duration_minutes: row.duration_minutes,
      is_published: row.is_published,
      is_approved: row.is_approved,
      zoom_url: row.zoom_url,
      zoom_meeting_id: row.zoom_meeting_id,
      zoom_passcode: row.zoom_passcode,
      category: category ?? null,
    };
  });
  const applicationStatus = profile.instructor_application_status
    ? applicationStatusLabels[profile.instructor_application_status]
    : null;

  return (
    <div>
      <Link
        href="/admin/instructors"
        className="mb-6 inline-flex items-center text-sm text-gray-500 hover:text-gray-700"
      >
        <ArrowLeft className="mr-1 h-4 w-4" />
        講師一覧に戻る
      </Link>

      {filledFromApplication && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          一部の項目は講師申込の内容で補っています。承認済みの申込は講師アカウントにも反映されます。
        </p>
      )}

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <InstructorAvatar
              name={profile.full_name}
              src={avatarUrl}
              className="mx-auto h-24 w-24 sm:mx-0"
              fallbackClassName="text-2xl"
            />
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <h1 className="text-2xl font-bold text-gray-900">
                  {profile.full_name || "名前未設定"}
                </h1>
                <Badge variant="secondary">
                  {profile.role ? roleLabels[profile.role as UserRole] || profile.role : "未設定"}
                </Badge>
                <Badge
                  variant="secondary"
                  className={
                    profile.is_public
                      ? "bg-green-100 text-green-700"
                      : "bg-gray-100 text-gray-500"
                  }
                >
                  {profile.is_public ? "公開" : "非公開"}
                </Badge>
                {applicationStatus && (
                  <Badge variant="secondary" className={applicationStatus.className}>
                    申込 {applicationStatus.label}
                  </Badge>
                )}
                {profile.is_public && !profile.name_public && (
                  <Badge variant="secondary" className="bg-amber-50 text-amber-800">
                    名前非表示
                  </Badge>
                )}
              </div>
              <div className="mt-3 space-y-1 text-sm text-gray-600">
                {profile.email && (
                  <p className="flex items-center justify-center gap-1.5 sm:justify-start">
                    <Mail className="h-3.5 w-3.5 text-gray-400" />
                    <a href={`mailto:${profile.email}`} className="hover:underline">
                      {profile.email}
                    </a>
                  </p>
                )}
                {profile.phone && (
                  <p className="flex items-center justify-center gap-1.5 sm:justify-start">
                    <Phone className="h-3.5 w-3.5 text-gray-400" />
                    <a href={`tel:${profile.phone}`} className="hover:underline">
                      {profile.phone}
                    </a>
                  </p>
                )}
                {(profile.salon_location || profile.salon_name) && (
                  <p className="flex items-center justify-center gap-1.5 sm:justify-start">
                    <MapPin className="h-3.5 w-3.5 text-gray-400" />
                    {[profile.salon_location, profile.salon_name].filter(Boolean).join(" / ")}
                  </p>
                )}
                <p className="flex items-center justify-center gap-1.5 sm:justify-start">
                  {rawProfile.line_user_id ? "LINE接続済" : "LINE未接続"}
                  <span className="text-gray-400">
                    （手で結ぶ場合は
                    <Link href="/admin/line?tab=instructor" className="mx-1 text-brand-600 hover:underline">
                      公式LINE
                    </Link>
                    から）
                  </span>
                </p>
              </div>
              {profile.is_public && (
                <p className="mt-3">
                  <Link
                    href={`/instructors/${profile.id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-sm text-brand-600 hover:underline"
                  >
                    公開ページを見る
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </p>
              )}
              <NamePublicToggle
                instructorId={profile.id}
                initial={profile.name_public !== false}
              />
              {rawProfile.role !== "admin" && (
                <RemoveInstructorButton
                  instructorId={profile.id}
                  instructorName={profile.full_name || ""}
                />
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="mt-6 space-y-4">
        {profile.bio && <Section icon={UserCircle} title="自己紹介" body={profile.bio} />}
        {profile.strengths && <Section icon={Sparkles} title="強み" body={profile.strengths} />}
        {profile.training_topics && (
          <Section icon={GraduationCap} title="研修内容" body={profile.training_topics} />
        )}
        {profile.work_description && (
          <Section icon={Briefcase} title="仕事内容" body={profile.work_description} />
        )}

        {industryLinks.some((link) => link.name) && (
          <Card>
            <CardContent className="pt-6">
              <h2 className="text-base font-semibold text-gray-900">業種・専門分野</h2>
              <ul className="mt-3 space-y-1.5">
                {industryLinks
                  .filter((link) => link.name)
                  .map((link, index) => (
                    <li key={`${link.name}-${index}`} className="text-sm text-gray-700">
                      <span className="font-medium">{link.name}</span>
                      {link.url && (
                        <a
                          href={
                            link.url.startsWith("@")
                              ? `https://instagram.com/${link.url.slice(1)}`
                              : link.url
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-2 inline-flex items-center gap-0.5 text-brand-600 hover:underline"
                        >
                          {link.url}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </li>
                  ))}
              </ul>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="pt-6">
            <h2 className="text-base font-semibold text-gray-900">申込・連絡情報</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <DetailItem
                label="興味度"
                value={optionLabel(INTEREST_LEVELS, profile.interest_level)}
              />
              <DetailItem
                label="希望時間帯"
                value={optionLabel(TIME_SLOTS, profile.preferred_time_slot)}
              />
              <DetailItem
                label="Q&A対応"
                value={optionLabel(QA_PREFERENCES, profile.qa_preference)}
              />
              <DetailItem
                label="配信形式"
                value={optionLabel(DELIVERY_PREFERENCES, profile.delivery_preference)}
              />
              <DetailItem
                label="アーカイブ可否"
                value={optionLabel(ARCHIVE_PERMISSIONS, profile.archive_permission)}
              />
              <DetailItem
                label="登壇頻度"
                value={optionLabel(LECTURE_FREQUENCIES, profile.lecture_frequency)}
              />
              <DetailItem
                label="連絡手段"
                value={optionLabel(CONTACT_PREFERENCES, profile.contact_preference)}
              />
              <DetailItem
                label="LINE紹介OK"
                value={
                  profile.line_intro_ok == null
                    ? null
                    : profile.line_intro_ok
                      ? "はい"
                      : "いいえ"
                }
              />
              <DetailItem
                label="申込日"
                value={
                  profile.applied_at
                    ? format(new Date(profile.applied_at), "yyyy/M/d", { locale: ja })
                    : null
                }
              />
              <DetailItem
                label="登録日"
                value={format(new Date(profile.created_at), "yyyy/M/d", { locale: ja })}
              />
              <DetailItem label="備考・その他" value={profile.application_notes} />
            </dl>
          </CardContent>
        </Card>
      </div>

      <div className="mt-8">
        <h2 className="mb-3 text-lg font-semibold text-gray-900">
          担当研修
          <span className="ml-2 text-sm font-normal text-gray-400">{seminars.length}件</span>
        </h2>
        {seminars.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-gray-400">
              担当研修はまだありません
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {seminars.map((s) => (
              <Card key={s.id} className="transition-shadow hover:shadow-md">
                <CardContent className="py-4">
                  <div className="flex items-center gap-3">
                    <Link href={`/seminars/${s.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                      <div
                        className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-lg text-white"
                        style={{ backgroundColor: s.category?.color || "#9333ea" }}
                      >
                        <Calendar className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-gray-900">{s.title}</p>
                        <p className="text-xs text-gray-500">
                          {seminarTypeLabels[s.seminar_type] || s.seminar_type}
                          {s.category?.name ? ` ・ ${s.category.name}` : ""}
                          {s.scheduled_at &&
                            ` ・ ${format(new Date(s.scheduled_at), "M/d（E）HH:mm", { locale: ja })}`}
                        </p>
                      </div>
                    </Link>
                    <div className="flex flex-shrink-0 flex-col items-end gap-1">
                      <Badge
                        variant="secondary"
                        className={
                          s.is_published
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-100 text-gray-500"
                        }
                      >
                        {s.is_published ? "公開" : "非公開"}
                      </Badge>
                      <Badge
                        variant="secondary"
                        className={
                          s.is_approved
                            ? "bg-blue-100 text-blue-700"
                            : "bg-amber-100 text-amber-800"
                        }
                      >
                        {s.is_approved ? "承認済" : "未承認"}
                      </Badge>
                    </div>
                  </div>
                  <div className="mt-3">
                    <AdminZoomJoin
                      zoomUrl={s.zoom_url}
                      zoomMeetingId={s.zoom_meeting_id}
                      zoomPasscode={s.zoom_passcode}
                      seminarType={s.seminar_type}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  body,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <h2 className="flex items-center gap-2 text-base font-semibold text-gray-900">
          <Icon className="h-4 w-4 text-brand-500" />
          {title}
        </h2>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-gray-600">{body}</p>
      </CardContent>
    </Card>
  );
}

function DetailItem({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === "" || value === "-") return null;
  return (
    <div>
      <dt className="text-xs font-medium text-gray-500">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap text-sm text-gray-900">{value}</dd>
    </div>
  );
}
