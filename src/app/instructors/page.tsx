import type { Metadata } from "next";
import { GraduationCap } from "lucide-react";
import { createPublicClient } from "@/lib/supabase/public";
import { Card, CardContent } from "@/components/ui/card";
import { InstructorsList } from "@/components/instructors/instructors-list";
import { pageTitle } from "@/lib/brand";
import {
  mergePublicInstructor,
  publicInstructorName,
} from "@/lib/instructor-profile-view";

export const revalidate = 60;

export const metadata: Metadata = {
  title: pageTitle("講師一覧"),
  description: "業種や専門分野から、学びたい講師を見つけましょう。",
};

export default async function InstructorsPage() {
  const supabase = createPublicClient();

  let { data, error } = await supabase
    .from("profiles")
    .select(
      "id, full_name, avatar_url, line_picture_url, industries, industry_links, website_urls, strengths, training_topics, work_description, salon_name, salon_location, bio, is_public, name_public, instructor_application_status, created_at"
    )
    .eq("is_public", true)
    .or("role.eq.instructor,instructor_application_status.eq.approved")
    .order("created_at", { ascending: false });

  if (error) {
    const fallback = await supabase
      .from("profiles")
      .select(
        "id, full_name, avatar_url, line_picture_url, industries, industry_links, website_urls, strengths, training_topics, work_description, salon_name, salon_location, bio, is_public, name_public, instructor_application_status, created_at"
      )
      .eq("is_public", true)
      .eq("role", "instructor")
      .order("created_at", { ascending: false });
    data = fallback.data;
    error = fallback.error;
  }

  const instructors = (data || []).map((row) => {
    const view = mergePublicInstructor(row);
    return {
      id: view.id,
      full_name: publicInstructorName(view.full_name, view.name_public),
      avatar_url: view.avatar_url,
      industries: view.industries,
      strengths: view.strengths,
      training_topics: view.training_topics,
      work_description: view.work_description,
      salon_name: view.salon_name,
      salon_location: view.salon_location,
      name_public: view.name_public,
      created_at: row.created_at,
    };
  });

  return (
    <div className="flex flex-1 flex-col">

      <main className="flex-1 bg-gray-50">
        <div className="gradient-hero">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <h1 className="text-3xl font-bold text-white">講師一覧</h1>
            <p className="mt-2 text-brand-100">
              業種や専門分野から、学びたい講師を見つけましょう。
            </p>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {error ? (
            <Card>
              <CardContent className="py-16 text-center">
                <GraduationCap className="mx-auto h-12 w-12 text-gray-300" />
                <p className="mt-4 text-gray-600">講師一覧の読み込みに失敗しました。</p>
                <p className="mt-2 text-sm text-gray-400">しばらくしてから再度お試しください。</p>
              </CardContent>
            </Card>
          ) : (
            <InstructorsList instructors={instructors} />
          )}
        </div>
      </main>

    </div>
  );
}
