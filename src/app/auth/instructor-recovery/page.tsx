import Link from "next/link";
import { redirect } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { InstructorRecoveryActions } from "@/components/auth/instructor-recovery-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { findInstructorLoginTarget } from "@/lib/adopt-instructor-login";
import { instructorLoginPath } from "@/lib/instructor-panel-path";
import { pageTitle } from "@/lib/brand";
import { safeAppPath } from "@/lib/line-connect";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = {
  title: pageTitle("講師パネルへの入り方"),
};

export default async function InstructorRecoveryPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const { redirect: redirectParam } = await searchParams;
  const next = safeAppPath(redirectParam, "/instructor");
  const instructorNext = next.startsWith("/instructor") ? next : "/instructor";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(instructorLoginPath(instructorNext));
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, email, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role === "instructor" || profile?.role === "admin") {
    redirect(instructorNext);
  }

  const target = await findInstructorLoginTarget(user.id, user);
  if (target) {
    redirect(`/api/auth/adopt-instructor?redirect=${encodeURIComponent(instructorNext)}`);
  }

  const currentEmail = (profile?.email || user.email || "").trim();

  return (
    <div className="flex flex-1 flex-col bg-gray-50">
      <main className="flex-1 py-10 sm:py-14">
        <div className="mx-auto max-w-lg px-4">
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <GraduationCap className="h-6 w-6" />
              </div>
              <CardTitle className="text-xl">別の会員としてログインしています</CardTitle>
              <CardDescription>
                いまのアカウントは講師パネルを開けません。講師の方は、公式LINEのログインか、申請時のメールで入り直してください。
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950">
                <p>
                  いまログインしている会員
                  {profile?.full_name ? `（${profile.full_name}）` : ""}
                  {currentEmail ? ` / ${currentEmail}` : ""}
                  は、講師アカウントとは別です。
                </p>
                <p className="mt-2">
                  名前だけでは講師アカウントへ切り替えません。公式LINEが講師に結びついていれば、LINEでログインすると講師パネルと予約画面に入れます。
                </p>
              </div>
              <InstructorRecoveryActions redirect={instructorNext} />
              <Button asChild variant="ghost" className="w-full">
                <Link href="/dashboard">視聴者のマイページのまま進む</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
