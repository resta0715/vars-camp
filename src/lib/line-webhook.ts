import { NextResponse } from "next/server";
import { type LineAudience, replyLineMessages, verifyLineSignature } from "@/lib/line";
import {
  createInstructorApplyToken,
  instructorApplyReply,
  instructorApplyUrl,
  isInstructorApplyText,
  joinMenuReply,
  joinUrlWithLineToken,
  LINE_FOLLOW_WELCOME,
} from "@/lib/line-apply-link";
import { recordLineFollowerEvent } from "@/lib/line-followers";
import { FAQ_MENU_TEXT, FAQ_QUICK_REPLIES, FAQ_REPLIES, matchFaqTopic } from "@/lib/line-faq";
import {
  closeOpenRelays,
  forwardRelayMessage,
  getPendingAction,
  instructorPickerFlex,
  listRelayInstructors,
  openRelay,
  setPendingAction,
} from "@/lib/line-relay";

type LineSource = {
  type?: string;
  userId?: string;
};

type LineEvent = {
  type?: string;
  timestamp?: number;
  replyToken?: string;
  source?: LineSource;
  message?: { type?: string; text?: string };
  postback?: { data?: string };
};

function lineUserIdFrom(event: LineEvent): string | null {
  const userId = event.source?.userId;
  if (event.source?.type !== "user") return null;
  if (typeof userId !== "string" || !userId.startsWith("U") || userId.length < 20) {
    return null;
  }
  return userId;
}

function faqQuickReply() {
  return {
    items: FAQ_QUICK_REPLIES.map((item) => ({
      type: "action",
      action: { type: "message", label: item.label, text: item.text },
    })),
  };
}

async function replyFaq(
  replyToken: string | undefined,
  topic: keyof typeof FAQ_REPLIES | "menu",
  audience: LineAudience
) {
  if (!replyToken) return;
  if (topic === "menu") {
    await replyLineMessages(
      replyToken,
      [{ type: "text", text: FAQ_MENU_TEXT, quickReply: faqQuickReply() }],
      audience
    );
    return;
  }
  await replyLineMessages(
    replyToken,
    [{ type: "text", text: FAQ_REPLIES[topic], quickReply: faqQuickReply() }],
    audience
  );
}

async function replyInstructorApplyLink(
  replyToken: string | undefined,
  lineUserId: string,
  audience: LineAudience
) {
  if (!replyToken) return;
  const applyToken = createInstructorApplyToken(lineUserId);
  const text = applyToken
    ? instructorApplyReply(instructorApplyUrl(applyToken))
    : "いま申込ページを用意できません。しばらくしてから、もう一度「講師登録」と送ってください。";
  await replyLineMessages(replyToken, [{ type: "text", text }], audience);
}

async function replyJoinLink(
  replyToken: string | undefined,
  lineUserId: string,
  audience: LineAudience
) {
  if (!replyToken) return;
  const applyToken = createInstructorApplyToken(lineUserId);
  const text = applyToken
    ? joinMenuReply(joinUrlWithLineToken(applyToken))
    : "いま登録ページを用意できません。しばらくしてから、もう一度メニューの「登録」を押してください。";
  await replyLineMessages(replyToken, [{ type: "text", text }], audience);
}

async function startInstructorPicker(replyToken: string | undefined, audience: LineAudience) {
  if (!replyToken) return;
  const instructors = await listRelayInstructors();
  if (instructors.length === 0) {
    await replyLineMessages(
      replyToken,
      [
        {
          type: "text",
          text: "いま公式LINEにいる講師がいないため、取り次ぎできません。運営へご連絡ください。",
        },
      ],
      audience
    );
    return;
  }
  await replyLineMessages(
    replyToken,
    [
      { type: "text", text: "話したい講師を選んでください。" },
      instructorPickerFlex(instructors),
    ],
    audience
  );
}

export async function handleLineWebhook(request: Request, audience: LineAudience) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-line-signature");

  if (!verifyLineSignature(rawBody, signature, audience)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let body: { events?: LineEvent[] };
  try {
    body = JSON.parse(rawBody) as { events?: LineEvent[] };
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const events = Array.isArray(body.events) ? body.events : [];
  for (const event of events) {
    const lineUserId = lineUserIdFrom(event);
    if (!lineUserId) continue;

    const at = typeof event.timestamp === "number" ? new Date(event.timestamp) : new Date();
    try {
      if (event.type === "follow" || event.type === "message") {
        await recordLineFollowerEvent({ lineUserId, status: "followed", at, audience });
      } else if (event.type === "unfollow") {
        await recordLineFollowerEvent({ lineUserId, status: "unfollowed", at, audience });
      }

      const token = event.replyToken;
      const postback = event.postback?.data || "";

      if (event.type === "follow") {
        if (token) {
          await replyLineMessages(
            token,
            [{ type: "text", text: LINE_FOLLOW_WELCOME }],
            audience
          );
        }
        continue;
      }

      if (event.type === "postback" && postback === "action=instructor_apply") {
        await replyInstructorApplyLink(token, lineUserId, audience);
        continue;
      }

      if (event.type === "postback" && postback === "action=open_join") {
        await replyJoinLink(token, lineUserId, audience);
        continue;
      }

      if (event.type === "postback" && postback === "action=faq") {
        await replyFaq(token, "menu", audience);
        continue;
      }

      if (event.type === "postback" && postback === "action=ask_instructor") {
        await startInstructorPicker(token, audience);
        continue;
      }

      if (event.type === "postback" && postback.startsWith("ask_instructor:")) {
        const instructorId = postback.slice("ask_instructor:".length);
        await setPendingAction(lineUserId, "awaiting_question", {
          instructor_id: instructorId,
        });
        if (token) {
          await replyLineMessages(
            token,
            [{ type: "text", text: "講師に伝える内容を、このトークに送ってください。" }],
            audience
          );
        }
        continue;
      }

      if (event.type !== "message" || event.message?.type !== "text") continue;
      const text = (event.message.text || "").trim();
      if (!text) continue;

      if (isInstructorApplyText(text)) {
        await replyInstructorApplyLink(token, lineUserId, audience);
        continue;
      }

      if (text === "終了") {
        const closed = await closeOpenRelays(lineUserId);
        await setPendingAction(lineUserId, null, null);
        if (token) {
          await replyLineMessages(
            token,
            [{ type: "text", text: closed ? "取り次ぎを終了しました。" : "開いている取り次ぎはありません。" }],
            audience
          );
        }
        continue;
      }

      const pending = await getPendingAction(lineUserId);
      if (pending?.action === "awaiting_question") {
        const instructorId = String(pending.payload?.instructor_id || "");
        const opened = instructorId
          ? await openRelay({
              viewerLineUserId: lineUserId,
              instructorProfileId: instructorId,
              text,
            })
          : { ok: false as const, error: "講師が選べていません" };
        await setPendingAction(lineUserId, null, null);
        if (token) {
          await replyLineMessages(
            token,
            [
              {
                type: "text",
                text: opened.ok
                  ? "講師に送りました。返信があればこのトークに届きます。"
                  : opened.error,
              },
            ],
            audience
          );
        }
        continue;
      }

      const faq = matchFaqTopic(text);
      if (faq === "ask_instructor") {
        await startInstructorPicker(token, audience);
        continue;
      }
      if (faq) {
        await replyFaq(token, faq, audience);
        continue;
      }

      const relayed = await forwardRelayMessage({
        fromLineUserId: lineUserId,
        text,
        replyToken: token,
      });
      if (relayed) continue;
    } catch (error) {
      console.error("[line webhook]", audience, event.type, error);
    }
  }

  return NextResponse.json({ ok: true, audience });
}
