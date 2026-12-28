import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LineConnectPanel } from "@/components/line/line-connect-panel";
import { pageTitle } from "@/lib/brand";
import {
  INSTRUCTOR_LINE_CONNECT_PATH,
  LINE_CONNECT_ERRORS,
  lineConnectErrorMessage,
} from "@/lib/line-connect";

export const dynamic = "force-dynamic";
export const metadata = {
  title: pageTitle("LINEをつなぐ"),
};

export default async function InstructorLineConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { ok, error } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/auth/login?redirect=${encodeURIComponent(INSTRUCTOR_LINE_CONNECT_PATH)}`);

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, full_name, avatar_url, email, line_user_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) redirect(`/auth/login?redirect=${encodeURIComponent(INSTRUCTOR_LINE_CONNECT_PATH)}`);

  if (profile.role !== "instructor" && profile.role !== "admin") {
    redirect(`/api/auth/adopt-instructor?redirect=${encodeURIComponent(INSTRUCTOR_LINE_CONNECT_PATH)}`);
  }

  const isInstructor = profile.role === "instructor" || profile.role === "admin";
  const connected = Boolean(profile.line_user_id);

  return (
    <div className="flex flex-1 flex-col bg-gray-50">
      <main className="flex-1 py-10 sm:py-14">
        <div className="mx-auto max-w-lg px-4">
          <LineConnectPanel
            connected={connected}
            ok={ok === "1"}
            errorMessage={error === "not_instructor" ? null : lineConnectErrorMessage(error)}
            isInstructor
            allowSkip={isInstructor}
            nextHref="/instructor"
            connectRedirect={INSTRUCTOR_LINE_CONNECT_PATH}
            blockedMessage={isInstructor ? null : LINE_CONNECT_ERRORS.not_instructor}
          />
        </div>
      </main>
    </div>
  );
}
