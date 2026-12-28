"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type JoinProfile = {
  role: string | null;
  instructor_application_status: string | null;
};

export function JoinStatus() {
  const [profile, setProfile] = useState<JoinProfile | null>(null);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;

    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.user) return;
        const { data } = await supabase
          .from("profiles")
          .select("role, instructor_application_status")
          .eq("id", session.user.id)
          .maybeSingle();
        if (active && data) setProfile(data as JoinProfile);
      } catch {
        // ログインが取れないときは分岐カードだけ出す
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!profile) return null;

  const isInstructor = profile.role === "instructor" || profile.role === "admin";
  const isPendingInstructor =
    profile.instructor_application_status === "pending" && !isInstructor;
  const isApprovedInstructor =
    profile.instructor_application_status === "approved" || isInstructor;

  return (
    <div className="mt-6 space-y-2 rounded-2xl border border-brand-100 bg-brand-50 px-5 py-4 text-sm leading-relaxed text-brand-900">
      <p>
        すでに登録済みです。
        {isInstructor ? (
          <>
            {" "}
            <Link href="/instructor" className="font-medium text-brand-700 underline">
              講師パネル
            </Link>
            へ進めます。
          </>
        ) : (
          <>
            {" "}
            <Link href="/dashboard" className="font-medium text-brand-700 underline">
              マイページ
            </Link>
            へ進めます。
          </>
        )}
      </p>
      {isPendingInstructor && (
        <p>講師の申込は受け付け済みです。運営からの連絡をお待ちください。</p>
      )}
      {isApprovedInstructor && !isInstructor && (
        <p>講師申込は承認済みです。ログイン後に講師メニューが使えます。</p>
      )}
    </div>
  );
}
