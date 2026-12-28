import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LineConnectPanel } from "@/components/line/line-connect-panel";
import { pageTitle } from "@/lib/brand";
import {
  LINE_CONNECT_PATH,
  isInstructorLineConnectPath,
  lineConnectErrorMessage,
  safeAppPath,
  withSearch,
} from "@/lib/line-connect";

export const dynamic = "force-dynamic";
export const metadata = {
  title: pageTitle("公式LINEとつなぐ"),
};

export default async function LineConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; redirect?: string }>;
}) {
  const { ok, error, redirect: nextParam } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/auth/login?redirect=${encodeURIComponent(LINE_CONNECT_PATH)}`);

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, full_name, avatar_url, email, line_user_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) redirect(`/auth/login?redirect=${encodeURIComponent(LINE_CONNECT_PATH)}`);

  const isInstructor = profile.role === "instructor" || profile.role === "admin";
  const connected = Boolean(profile.line_user_id);
  const fallback = isInstructor ? "/instructor" : "/dashboard";
  const nextHref = isInstructorLineConnectPath(nextParam || "")
    ? "/instructor"
    : safeAppPath(nextParam, fallback);
  const connectRedirect = withSearch(LINE_CONNECT_PATH, {
    redirect: nextHref === fallback ? null : nextHref,
    ok: null,
    error: null,
  });

  return (
    <div className="flex flex-1 flex-col bg-gray-50">
      <main className="flex-1 py-10 sm:py-14">
        <div className="mx-auto max-w-lg px-4">
          <LineConnectPanel
            connected={connected}
            ok={ok === "1"}
            errorMessage={lineConnectErrorMessage(error)}
            isInstructor={isInstructor}
            allowSkip
            nextHref={nextHref}
            connectRedirect={connectRedirect}
          />
        </div>
      </main>
    </div>
  );
}
