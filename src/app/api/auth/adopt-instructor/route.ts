import { NextResponse } from "next/server";
import {
  findInstructorLoginTarget,
  instructorRecoveryPath,
  swapSessionToInstructor,
} from "@/lib/adopt-instructor-login";
import { safeAppPath } from "@/lib/line-connect";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const redirect = safeAppPath(searchParams.get("redirect"), "/instructor");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(
      `${origin}/auth/login?redirect=${encodeURIComponent(redirect)}`
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.role === "instructor" || profile?.role === "admin") {
    return NextResponse.redirect(`${origin}${redirect.startsWith("/instructor") ? redirect : "/instructor"}`);
  }

  const target = await findInstructorLoginTarget(user.id, user);
  if (!target) {
    return NextResponse.redirect(`${origin}${instructorRecoveryPath(redirect)}`);
  }
  const swapped = await swapSessionToInstructor(supabase, target.email);
  if (!swapped) {
    return NextResponse.redirect(`${origin}${instructorRecoveryPath(redirect)}`);
  }
  const next = redirect.startsWith("/instructor") ? redirect : "/instructor";
  return NextResponse.redirect(`${origin}${next}`);
}
