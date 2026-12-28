import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  EARLY_VIEWER_SLOTS,
  isEarlyViewerSlot,
  toJstHour,
  toJstMinute,
  toJstYmd,
} from "@/lib/academy-schedule";
import {
  JAN_CONFIRMED_DESCRIPTION,
  JAN_CONFIRMED_TITLE,
  insertJanConfirmedSeminar,
  resolveJanInstructorId,
} from "@/lib/jan-confirmed";
import { JAN_LAUNCH_CAMPAIGN, janLaunchAt } from "@/lib/jan-launch";

type SlotRow = {
  id: string;
  scheduled_at: string;
  title: string | null;
  description: string | null;
  is_published: boolean | null;
  is_approved: boolean | null;
  created_at: string | null;
};

function createFreshAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    throw new Error("Supabase admin credentials are not configured");
  }
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      fetch: (input: RequestInfo | URL, init?: RequestInit) =>
        fetch(input, { ...init, cache: "no-store" }),
    },
  });
}

function matchesSlot(scheduledAt: string, ymd: string, hour: number): boolean {
  return toJstYmd(scheduledAt) === ymd && toJstHour(scheduledAt) === hour && toJstMinute(scheduledAt) === 0;
}

function oldest(rows: SlotRow[]): SlotRow | null {
  if (rows.length === 0) return null;
  return rows
    .slice()
    .sort((a, b) => String(a.created_at || "").localeCompare(String(b.created_at || "")))[0];
}

async function publishFlags(admin: SupabaseClient, id: string) {
  const { error } = await admin
    .from("seminars")
    .update({ is_published: true, is_approved: true })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

async function seminarsOnSlot(
  admin: SupabaseClient,
  ymd: string,
  hour: number
): Promise<SlotRow[]> {
  const at = janLaunchAt(ymd, hour);
  const { data, error } = await admin
    .from("seminars")
    .select("id, title, description, scheduled_at, is_published, is_approved, created_at")
    .gte("scheduled_at", at.toISOString())
    .lt("scheduled_at", new Date(at.getTime() + 60 * 60 * 1000).toISOString());
  if (error) throw new Error(error.message);
  return ((data || []) as SlotRow[]).filter(
    (row) => row.scheduled_at && matchesSlot(row.scheduled_at, ymd, hour)
  );
}

function isPlaceholderDuplicate(row: SlotRow): boolean {
  return row.title === JAN_CONFIRMED_TITLE && (row.description || "") === JAN_CONFIRMED_DESCRIPTION;
}

async function removePlaceholderDuplicate(admin: SupabaseClient, id: string) {
  const deleted = await admin.from("seminars").delete().eq("id", id);
  if (!deleted.error) return;
  await admin.from("seminars").update({ is_published: false }).eq("id", id);
}

async function instructorFromBooking(
  admin: SupabaseClient,
  ymd: string,
  hour: number
): Promise<string | null> {
  const { data: invites, error: inviteError } = await admin
    .from("launch_invites")
    .select("instructor_id")
    .eq("campaign", JAN_LAUNCH_CAMPAIGN)
    .eq("claimed_ymd", ymd)
    .eq("claimed_hour", hour)
    .limit(1);
  if (inviteError) throw new Error(inviteError.message);
  const invited = invites?.[0]?.instructor_id;
  if (typeof invited === "string" && invited) return invited;

  const { data: bookings, error: bookingError } = await admin
    .from("jan_public_bookings")
    .select("name, email")
    .eq("campaign", JAN_LAUNCH_CAMPAIGN)
    .eq("ymd", ymd)
    .eq("hour", hour)
    .limit(1);
  if (bookingError) throw new Error(bookingError.message);
  const booking = bookings?.[0];
  if (typeof booking?.email === "string" && typeof booking?.name === "string") {
    return resolveJanInstructorId(admin, booking.email, booking.name);
  }

  const at = janLaunchAt(ymd, hour);
  const { data: holds, error: holdError } = await admin
    .from("instructor_holds")
    .select("instructor_id, starts_at")
    .eq("status", "tentative")
    .gte("starts_at", at.toISOString())
    .lt("starts_at", new Date(at.getTime() + 60 * 60 * 1000).toISOString());
  if (holdError) throw new Error(holdError.message);
  const hold = (holds || []).find(
    (row) => row.starts_at && matchesSlot(row.starts_at as string, ymd, hour)
  );
  if (typeof hold?.instructor_id === "string" && hold.instructor_id) return hold.instructor_id;
  return null;
}

/**
 * 早期公開枠だけを視聴者向けセミナーにする。
 * 既にあるセミナーのタイトルと説明は変えない。無いときだけ、確定済みの仮タイトルで作る。
 */
export async function ensureEarlyViewerSeminars(admin: SupabaseClient): Promise<void> {
  const { data, error } = await admin
    .from("seminars")
    .select("id, title, description, scheduled_at, is_published, is_approved, created_at")
    .gte("scheduled_at", "2027-01-15T15:00:00.000Z")
    .lt("scheduled_at", "2027-01-31T15:00:00.000Z");
  if (error) throw new Error(error.message);

  const rows = ((data || []) as SlotRow[]).filter(
    (row) => row.scheduled_at && isEarlyViewerSlot(row.scheduled_at)
  );

  for (const slot of EARLY_VIEWER_SLOTS) {
    let matched = rows.filter((row) => matchesSlot(row.scheduled_at, slot.ymd, slot.hour));
    if (matched.length === 0) {
      matched = await seminarsOnSlot(admin, slot.ymd, slot.hour);
    }
    const keep = oldest(matched);
    for (const extra of matched) {
      if (!keep || extra.id === keep.id || !isPlaceholderDuplicate(extra)) continue;
      await removePlaceholderDuplicate(admin, extra.id);
    }
    if (keep) {
      if (keep.is_published !== true || keep.is_approved !== true) {
        await publishFlags(admin, keep.id);
      }
      continue;
    }

    const instructorId = await instructorFromBooking(admin, slot.ymd, slot.hour);
    if (!instructorId) {
      console.error(`[early-viewer] no instructor ${slot.ymd} ${slot.hour}`);
      continue;
    }
    const created = await insertJanConfirmedSeminar(admin, {
      instructorId,
      ymd: slot.ymd,
      hour: slot.hour,
      publish: true,
    });
    if ("error" in created) {
      const retry = oldest(await seminarsOnSlot(admin, slot.ymd, slot.hour));
      if (!retry) {
        console.error(`[early-viewer] create failed ${slot.ymd} ${slot.hour}`);
        continue;
      }
      if (retry.is_published !== true || retry.is_approved !== true) {
        await publishFlags(admin, retry.id);
      }
    }
  }

  await attachJan23Instructor(admin);
}

const JAN23_INSTRUCTOR_NAME = "かわもとえつこ";

async function attachJan23Instructor(admin: SupabaseClient) {
  const { data: profiles, error } = await admin
    .from("profiles")
    .select("id, full_name, role, name_public, is_public")
    .eq("full_name", JAN23_INSTRUCTOR_NAME);
  if (error) throw new Error(error.message);
  const matches = (profiles || []).filter((row) => row.full_name === JAN23_INSTRUCTOR_NAME);
  const profile =
    matches.find(
      (row) => row.role === "instructor" && row.name_public === true && row.is_public === true
    ) ||
    matches.find((row) => row.role === "instructor") ||
    matches[0];
  if (!profile?.id) {
    console.error("[early-viewer] jan23 profile not found");
    return;
  }

  const patch: { role?: string; name_public?: boolean; is_public?: boolean } = {};
  if (profile.role !== "instructor") patch.role = "instructor";
  if (profile.name_public !== true) patch.name_public = true;
  if (profile.is_public !== true) patch.is_public = true;
  if (Object.keys(patch).length > 0) {
    const { error: profileError } = await admin.from("profiles").update(patch).eq("id", profile.id);
    if (profileError) throw new Error(profileError.message);
  }

  const at = janLaunchAt("2027-01-23", 20);
  const { data: seminars, error: seminarError } = await admin
    .from("seminars")
    .select("id, instructor_id, scheduled_at, created_at")
    .gte("scheduled_at", at.toISOString())
    .lt("scheduled_at", new Date(at.getTime() + 60 * 60 * 1000).toISOString());
  if (seminarError) throw new Error(seminarError.message);
  const slotRows = (seminars || []).filter(
    (row) => row.scheduled_at && matchesSlot(row.scheduled_at as string, "2027-01-23", 20)
  );
  const keep = slotRows
    .slice()
    .sort((a, b) => String(a.created_at || "").localeCompare(String(b.created_at || "")))[0];
  if (!keep || keep.instructor_id === profile.id) return;
  const { error: moveError } = await admin
    .from("seminars")
    .update({ instructor_id: profile.id })
    .eq("id", keep.id);
  if (moveError) throw new Error(moveError.message);
}

export async function ensureEarlyViewerSeminarsPublished(): Promise<void> {
  try {
    await ensureEarlyViewerSeminars(createFreshAdmin());
  } catch (error) {
    const message = error instanceof Error ? error.message : "ensure failed";
    console.error("[early-viewer]", message);
  }
}
