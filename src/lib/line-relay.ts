import { createAdminClient } from "@/lib/supabase/admin";
import { pushLineText, replyLineMessages } from "@/lib/line";

export type RelayInstructor = {
  id: string;
  full_name: string;
  line_user_id: string;
};

export async function listRelayInstructors(): Promise<RelayInstructor[]> {
  const admin = createAdminClient();
  const { data: profiles } = await admin
    .from("profiles")
    .select("id, full_name, line_user_id")
    .eq("role", "instructor")
    .eq("is_public", true)
    .not("line_user_id", "is", null)
    .order("full_name");

  const withLine = (profiles || []).filter(
    (row) => typeof row.line_user_id === "string" && row.line_user_id.startsWith("U")
  );
  if (withLine.length === 0) return [];

  const ids = withLine.map((row) => row.line_user_id as string);
  const { data: followers } = await admin
    .from("line_followers")
    .select("line_user_id, status, audience")
    .in("line_user_id", ids);

  const followed = new Set(
    (followers || [])
      .filter((row) => row.status === "followed")
      .map((row) => row.line_user_id as string)
  );

  return withLine
    .filter((row) => followed.has(row.line_user_id as string))
    .map((row) => ({
      id: row.id as string,
      full_name: (row.full_name as string) || "講師",
      line_user_id: row.line_user_id as string,
    }));
}

export function instructorPickerFlex(instructors: RelayInstructor[]) {
  const bubbles = instructors.slice(0, 10).map((instructor) => ({
    type: "bubble",
    size: "micro",
    body: {
      type: "box",
      layout: "vertical",
      spacing: "md",
      contents: [
        {
          type: "text",
          text: instructor.full_name,
          weight: "bold",
          wrap: true,
          size: "sm",
        },
        {
          type: "button",
          style: "primary",
          height: "sm",
          action: {
            type: "postback",
            label: "この講師",
            data: `ask_instructor:${instructor.id}`,
            displayText: instructor.full_name,
          },
        },
      ],
    },
  }));

  return {
    type: "flex",
    altText: "問い合わせる講師を選んでください",
    contents: { type: "carousel", contents: bubbles },
  };
}

export async function setPendingAction(
  lineUserId: string,
  action: string | null,
  payload: Record<string, unknown> | null = null
): Promise<void> {
  const admin = createAdminClient();
  await admin
    .from("line_followers")
    .update({
      pending_action: action,
      pending_payload: payload,
      updated_at: new Date().toISOString(),
    })
    .eq("line_user_id", lineUserId);
}

export async function getPendingAction(lineUserId: string): Promise<{
  action: string | null;
  payload: Record<string, unknown> | null;
} | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("line_followers")
    .select("pending_action, pending_payload")
    .eq("line_user_id", lineUserId)
    .maybeSingle();
  if (!data) return null;
  return {
    action: (data.pending_action as string | null) || null,
    payload: (data.pending_payload as Record<string, unknown> | null) || null,
  };
}

export async function openRelay(input: {
  viewerLineUserId: string;
  instructorProfileId: string;
  text: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = createAdminClient();
  const { data: instructor } = await admin
    .from("profiles")
    .select("id, full_name, line_user_id")
    .eq("id", input.instructorProfileId)
    .maybeSingle();
  const instructorLineId = instructor?.line_user_id as string | null;
  if (!instructorLineId) {
    return { ok: false, error: "この講師は公式LINE未連携です" };
  }

  await admin
    .from("line_relays")
    .update({ status: "closed", closed_at: new Date().toISOString() })
    .eq("viewer_line_user_id", input.viewerLineUserId)
    .eq("status", "open");

  const { data: viewer } = await admin
    .from("line_followers")
    .select("display_name")
    .eq("line_user_id", input.viewerLineUserId)
    .maybeSingle();

  const { error } = await admin.from("line_relays").insert({
    viewer_line_user_id: input.viewerLineUserId,
    instructor_line_user_id: instructorLineId,
    instructor_profile_id: input.instructorProfileId,
    status: "open",
    last_direction: "viewer",
  });
  if (error) return { ok: false, error: error.message };

  const viewerName = (viewer?.display_name as string | null) || "受講者";
  const push = await pushLineText(
    instructorLineId,
    `【受講者から問い合わせ】\n${viewerName}さんからです。\n\n${input.text}\n\nこのトークに返信すると、相手に届きます。終わるときは「終了」と送ってください。`
  );
  if (!push.ok) return { ok: false, error: push.error };
  return { ok: true };
}

export async function closeOpenRelays(lineUserId: string): Promise<number> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { data } = await admin
    .from("line_relays")
    .update({ status: "closed", closed_at: now, updated_at: now })
    .or(`viewer_line_user_id.eq.${lineUserId},instructor_line_user_id.eq.${lineUserId}`)
    .eq("status", "open")
    .select("id");
  return data?.length || 0;
}

export async function forwardRelayMessage(input: {
  fromLineUserId: string;
  text: string;
  replyToken?: string;
}): Promise<boolean> {
  const admin = createAdminClient();
  const { data: asViewer } = await admin
    .from("line_relays")
    .select("id, instructor_line_user_id")
    .eq("viewer_line_user_id", input.fromLineUserId)
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (asViewer) {
    const push = await pushLineText(
      asViewer.instructor_line_user_id as string,
      `【受講者】\n${input.text}`
    );
    if (push.ok) {
      await admin
        .from("line_relays")
        .update({ last_direction: "viewer", updated_at: new Date().toISOString() })
        .eq("id", asViewer.id);
    }
    if (input.replyToken) {
      await replyLineMessages(input.replyToken, [
        { type: "text", text: push.ok ? "講師に送りました。" : "送信できませんでした。" },
      ]);
    }
    return true;
  }

  const { data: asInstructor } = await admin
    .from("line_relays")
    .select("id, viewer_line_user_id")
    .eq("instructor_line_user_id", input.fromLineUserId)
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (asInstructor) {
    const { data: profile } = await admin
      .from("profiles")
      .select("full_name")
      .eq("line_user_id", input.fromLineUserId)
      .maybeSingle();
    const name = (profile?.full_name as string | null) || "講師";
    const push = await pushLineText(
      asInstructor.viewer_line_user_id as string,
      `【${name}より】\n${input.text}`
    );
    if (push.ok) {
      await admin
        .from("line_relays")
        .update({ last_direction: "instructor", updated_at: new Date().toISOString() })
        .eq("id", asInstructor.id);
    }
    if (input.replyToken) {
      await replyLineMessages(input.replyToken, [
        { type: "text", text: push.ok ? "受講者に送りました。" : "送信できませんでした。" },
      ]);
    }
    return true;
  }

  return false;
}
