import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import {
  findInstructorLoginTarget,
  instructorHomePath,
  swapSessionToInstructor,
} from "@/lib/adopt-instructor-login";
import { instructorPanelPath, instructorRecoveryPath } from "@/lib/instructor-panel-path";
import { attachLineUserToProfile } from "@/lib/line-followers";
import { extractLineProfile } from "@/lib/line";
import { needsSalonProfile, syncViewerAuthProfile } from "@/lib/sync-line-user";
import {
  isInstructorLineConnectPath,
  isLineConnectPath,
  lineConnectHref,
  loginStartPath,
  safeAppPath,
  withSearch,
} from "@/lib/line-connect";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const redirect = safeAppPath(searchParams.get("redirect"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role, full_name, salon_name, phone, line_user_id")
          .eq("id", user.id)
          .maybeSingle();

        if (isLineConnectPath(redirect)) {
          if (
            isInstructorLineConnectPath(redirect) &&
            profile?.role !== "instructor" &&
            profile?.role !== "admin"
          ) {
            return NextResponse.redirect(
              `${origin}${withSearch(redirect, { error: "not_instructor", ok: null })}`
            );
          }

          const line = extractLineProfile(user);
          if (!line.lineUserId) {
            return NextResponse.redirect(`${origin}${withSearch(redirect, { error: null, ok: null })}`);
          }

          const attached = await attachLineUserToProfile({
            lineUserId: line.lineUserId,
            profileId: user.id,
            displayName: line.displayName,
            pictureUrl: line.picture,
          });
          if (!attached.ok) {
            const failCode = attached.error.includes("既に結びついて")
              ? "already_linked"
              : "attach_failed";
            return NextResponse.redirect(
              `${origin}${withSearch(redirect, { error: failCode, ok: null })}`
            );
          }
          return NextResponse.redirect(
            `${origin}${withSearch(redirect, { ok: "1", error: null })}`
          );
        }

        let activeUser = user;
        const instructorTarget = await findInstructorLoginTarget(user.id, user);
        if (instructorTarget) {
          const swapped = await swapSessionToInstructor(supabase, instructorTarget.email);
          if (swapped) {
            const {
              data: { user: instructorUser },
            } = await supabase.auth.getUser();
            if (instructorUser) activeUser = instructorUser;
          }
        }

        try {
          await syncViewerAuthProfile(activeUser);
        } catch (syncError) {
          console.error("[auth profile sync]", syncError);
        }

        const { data: synced } = await supabase
          .from("profiles")
          .select("role, full_name, salon_name, phone, line_user_id")
          .eq("id", activeUser.id)
          .maybeSingle();
        const current = synced || profile;
        const instructorRedirect = instructorPanelPath(redirect);
        const wantsInstructor = Boolean(instructorRedirect);
        if (
          wantsInstructor &&
          current?.role !== "instructor" &&
          current?.role !== "admin"
        ) {
          return NextResponse.redirect(
            `${origin}${instructorRecoveryPath(instructorRedirect || "/instructor")}`
          );
        }
        const hasLine = Boolean(current?.line_user_id || extractLineProfile(activeUser).lineUserId);
        const home = instructorHomePath(current?.role, instructorRedirect || redirect);
        const next = hasLine ? home : lineConnectHref(home);

        if (current && needsSalonProfile(current)) {
          return NextResponse.redirect(
            `${origin}/auth/salon/complete?redirect=${encodeURIComponent(next)}`
          );
        }
        return NextResponse.redirect(`${origin}${next}`);
      }
      return NextResponse.redirect(`${origin}${redirect}`);
    }
  }

  if (isLineConnectPath(redirect)) {
    return NextResponse.redirect(
      `${origin}${withSearch(redirect, { error: "auth_failed", ok: null })}`
    );
  }
  const from = loginStartPath(searchParams.get("from"));
  return NextResponse.redirect(`${origin}${from}?error=auth_failed`);
}
