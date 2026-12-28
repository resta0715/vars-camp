import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { ArrowLeft, UserCircle, Briefcase, Sparkles, GraduationCap, Calendar, ExternalLink } from "lucide-react";
import { createPublicClient } from "@/lib/supabase/public";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  mergePublicInstructor,
  publicInstructorName,
} from "@/lib/instructor-profile-view";
import { isVisibleToViewers } from "@/lib/academy-schedule";

export const revalidate = 60;

export default async function InstructorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = createPublicClient();

  const { data: raw } = await supabase
    .from("profiles")
    .select("id, full_name, avatar_url, line_picture_url, industries, industry_links, website_urls, strengths, training_topics, work_description, salon_name, salon_location, bio, is_public, name_public")
    .eq("id", id)
    .eq("is_public", true)
    .single();

  if (!raw) notFound();

  const instructor = mergePublicInstructor(raw);
  const displayName = publicInstructorName(
    instructor.full_name,
    instructor.name_public
  );
  const heading =
    displayName || instructor.salon_location || instructor.salon_name;

  const { data: seminars } = await supabase
    .from("seminars")
    .select("id, title, seminar_type, scheduled_at, duration_minutes, category:categories!seminars_category_id_fkey(name, color)")
    .eq("instructor_id", id)
    .eq("is_published", true)
    .eq("is_approved", true)
    .order("scheduled_at", { ascending: false })
    .limit(10);

  const visibleSeminars = (seminars || []).filter((s) => isVisibleToViewers(s));

  return (
    <div className="flex flex-1 flex-col">

      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
          <Link
            href="/instructors"
            className="mb-6 inline-flex items-center text-sm text-gray-500 hover:text-gray-700"
          >
            <ArrowLeft className="mr-1 h-4 w-4" />
            講師一覧に戻る
          </Link>

          {/* プロフィール */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                <div className="relative h-28 w-28 flex-shrink-0 overflow-hidden rounded-full border border-gray-100 bg-gray-100">
                  {instructor.avatar_url ? (
                    <Image
                      src={instructor.avatar_url}
                      alt={displayName || "講師"}
                      fill
                      sizes="112px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <UserCircle className="h-16 w-16 text-gray-300" />
                    </div>
                  )}
                </div>
                <div className="text-center sm:text-left">
                  {heading && (
                    <h1 className="text-2xl font-bold text-gray-900">
                      {heading}
                    </h1>
                  )}
                  {displayName && (instructor.salon_location || instructor.salon_name) && (
                    <p className="mt-1 text-sm text-gray-500">
                      {instructor.salon_location || instructor.salon_name}
                    </p>
                  )}
                  {(instructor.industries || []).length > 0 && (
                    <div className="mt-3 flex flex-wrap justify-center gap-1.5 sm:justify-start">
                      {(instructor.industries || []).map((ind: string) => (
                        <Badge key={ind} variant="secondary">{ind}</Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 詳細セクション */}
          <div className="mt-6 space-y-4">
            {instructor.strengths && (
              <Section icon={Sparkles} title="強み" body={instructor.strengths} />
            )}
            {instructor.training_topics && (
              <Section icon={GraduationCap} title="研修内容" body={instructor.training_topics} />
            )}
            {instructor.work_description && (
              <Section icon={Briefcase} title="仕事内容" body={instructor.work_description} />
            )}
            {instructor.bio && !instructor.strengths && !instructor.work_description && (
              <Section icon={UserCircle} title="自己紹介" body={instructor.bio} />
            )}
            {instructor.industry_links.some((link) => link.url) && (
              <Card>
                <CardContent className="pt-6">
                  <h2 className="text-base font-semibold text-gray-900">リンク</h2>
                  <ul className="mt-3 space-y-1.5">
                    {instructor.industry_links
                      .filter((link) => link.url)
                      .map((link, index) => (
                        <li key={`${link.name}-${index}`} className="text-sm text-gray-700">
                          <span className="font-medium">{link.name}</span>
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
                        </li>
                      ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>

          {/* 担当研修 */}
          {visibleSeminars && visibleSeminars.length > 0 && (
            <div className="mt-8">
              <h2 className="mb-3 text-lg font-semibold text-gray-900">担当している研修</h2>
              <div className="space-y-3">
                {visibleSeminars.map((s: any) => (
                  <Link key={s.id} href={`/seminars/${s.id}`}>
                    <Card className="transition-shadow hover:shadow-md">
                      <CardContent className="flex items-center gap-3 py-4">
                        <div
                          className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-lg text-white"
                          style={{ backgroundColor: s.category?.color || "#9333ea" }}
                        >
                          <Calendar className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-gray-900">{s.title}</p>
                          <p className="text-xs text-gray-500">
                            {s.category?.name}
                            {s.scheduled_at &&
                              ` ・ ${format(new Date(s.scheduled_at), "M/d（E）HH:mm", { locale: ja })}`}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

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
