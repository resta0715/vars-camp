import { loadOccupyingEvents } from "@/lib/academy-occupying";
import { toJstYmd } from "@/lib/academy-schedule";
import {
  JAN_LAUNCH_CAMPAIGN,
  JAN_LAUNCH_MAX,
  JAN_LAUNCH_YMDS,
  formatJanDay,
} from "@/lib/jan-launch";
import type { SupabaseClient } from "@supabase/supabase-js";

export type JanLaunchDayState = {
  ymd: string;
  label: string;
  available: boolean;
};

export async function loadJanLaunchState(admin: SupabaseClient) {
  const [{ data: claims }, occupying] = await Promise.all([
    admin
      .from("launch_invites")
      .select("claimed_ymd")
      .eq("campaign", JAN_LAUNCH_CAMPAIGN)
      .not("claimed_ymd", "is", null),
    loadOccupyingEvents(admin),
  ]);

  const taken = new Set<string>();
  for (const row of claims || []) {
    if (typeof row.claimed_ymd === "string") taken.add(row.claimed_ymd);
  }
  for (const event of occupying) {
    const ymd = toJstYmd(event.scheduled_at);
    if ((JAN_LAUNCH_YMDS as readonly string[]).includes(ymd)) taken.add(ymd);
  }

  const claimedCount = taken.size;
  const closed = claimedCount >= JAN_LAUNCH_MAX;
  const days: JanLaunchDayState[] = JAN_LAUNCH_YMDS.map((ymd) => ({
    ymd,
    label: formatJanDay(ymd),
    available: !closed && !taken.has(ymd),
  }));

  return { taken, claimedCount, closed, days };
}
