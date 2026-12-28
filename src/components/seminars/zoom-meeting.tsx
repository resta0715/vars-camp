"use client";

import { useState, useEffect, useRef } from "react";
import { Video, Clock, Loader2, AlertTriangle, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ZoomMeetingProps {
  seminarId: string;
  scheduledAt: string | null;
  durationMinutes: number;
  seminarType: string;
  isBooked: boolean;
  isSubscriber: boolean;
  isFree: boolean;
  canHost: boolean;
  /** 担当でない講師。参加者として入る。ホスト開始や時間制限の免除はしない。 */
  canJoin?: boolean;
  hasMeeting: boolean;
  /** 代理出席を指定した本人など、この講習に入れない理由 */
  blockedMessage?: string | null;
}

interface ZoomParticipant {
  userId?: number;
  displayName?: string;
  isHost?: boolean;
  userRole?: number;
  sharerOn?: boolean;
  audio?: string;
  muted?: boolean;
}

interface ZoomClient {
  init: (opts: Record<string, unknown>) => Promise<void>;
  join: (opts: Record<string, unknown>) => Promise<void>;
  leaveMeeting?: () => Promise<unknown>;
  on?: (event: string, callback: (payload: unknown) => void) => void;
  setViewType?: (viewType: string) => unknown;
  addPin?: (userId: number) => unknown;
  removeAllPins?: () => unknown;
  getAttendeeslist?: () => ZoomParticipant[];
  getCurrentUser?: () => ZoomParticipant | null;
  updateVideoOptions?: (opts: Record<string, unknown>) => void;
  mute?: (mute: boolean, userId?: number) => Promise<unknown> | unknown;
}

const JOIN_AUDIO_LABELS = [
  "オーディオに接続",
  "コンピューターでオーディオに接続",
  "コンピュータオーディオに接続",
  "オーディオに接続する",
  "Join Audio",
  "Join with Computer Audio",
  "Join Computer Audio",
];

function zoomErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error === "object") {
    const detail = error as { reason?: string; message?: string };
    const text = detail.reason || detail.message;
    if (text?.trim()) return text;
  }
  return "参加処理でエラーが発生しました";
}

function viewportSize(): { width: number; height: number } {
  const visual = window.visualViewport;
  return {
    width: Math.round(visual?.width || window.innerWidth),
    height: Math.round(visual?.height || window.innerHeight),
  };
}

/** スマホ幅でも画面内に収める。640px固定だと左が切れる。 */
function embeddedViewSize(): { width: number; height: number } {
  const view = viewportSize();
  const mobile = view.width < 768;
  const width = Math.max(280, view.width - (mobile ? 0 : 24));
  // Zoom の枠は映像の上下に見出しと操作ボタン（計80px）を足す。その分も引かないとボタンが画面外に出る
  const height = Math.max(220, view.height - (mobile ? 128 : 164));
  return { width, height };
}

function attendeesOf(client: ZoomClient | null): ZoomParticipant[] {
  try {
    const list = client?.getAttendeeslist?.();
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function currentUserOf(client: ZoomClient | null): ZoomParticipant | null {
  try {
    return client?.getCurrentUser?.() || null;
  } catch {
    return null;
  }
}

function findHostUserId(client: ZoomClient | null): number | null {
  const host = attendeesOf(client).find(
    (person) => person.isHost || person.userRole === 1
  );
  return typeof host?.userId === "number" ? host.userId : null;
}

function meetingHasShare(client: ZoomClient | null): boolean {
  return attendeesOf(client).some((person) => person.sharerOn);
}

function computerAudioJoined(client: ZoomClient | null): boolean {
  return currentUserOf(client)?.audio === "computer";
}

interface AppliedLayout {
  sharing: boolean;
  pinnedHostId: number | null;
}

/**
 * 参加者は講師を大きく固定。共有中は共有画面を優先する。
 * 表示の変更は user-updated を再び起こす。前回と同じなら SDK を呼ばない。
 * 毎回呼ぶと更新が無限に続き、Zoomの画面ごと落ちる。
 */
function applyLectureLayout(
  client: ZoomClient,
  applied: AppliedLayout,
  opts: { pinHost: boolean; sharing: boolean }
): AppliedLayout {
  const targetHostId = opts.pinHost && !opts.sharing ? findHostUserId(client) : null;
  if (applied.sharing === opts.sharing && applied.pinnedHostId === targetHostId) {
    return applied;
  }
  try {
    if (applied.sharing && !opts.sharing) client.setViewType?.("active");
    if (applied.pinnedHostId != null) client.removeAllPins?.();
    if (targetHostId != null) client.addPin?.(targetHostId);
  } catch {
    // 表示の調整に失敗しても入室は続ける
  }
  return { sharing: opts.sharing, pinnedHostId: targetHostId };
}

function clickByLabels(labels: string[]): boolean {
  const nodes = Array.from(
    document.querySelectorAll<HTMLElement>("button, [role='button'], a")
  );
  for (const node of nodes) {
    const text = `${node.innerText || ""} ${node.getAttribute("aria-label") || ""}`.replace(
      /\s+/g,
      " "
    );
    if (!labels.some((label) => text.includes(label))) continue;
    node.click();
    return true;
  }
  return false;
}

/** ツールバーの未接続ボタンは title が「オーディオ」だけ。「オーディオ設定」は押さない。 */
function clickToolbarAudio(root: HTMLElement | null): boolean {
  const button = Array.from(root?.querySelectorAll<HTMLElement>("button") || []).find((node) =>
    [node.title, node.getAttribute("aria-label")].some(
      (label) => label === "オーディオ" || label === "Audio"
    )
  );
  if (!button) return false;
  button.click();
  return true;
}

/** 録画の同意画面は、枠が画面幅いっぱいだと左の画面外に出る。中央に出す印をつける。 */
function revealConsentDialog() {
  document.querySelectorAll<HTMLElement>(".zoom-MuiPopper-root[role='dialog']").forEach((dialog) => {
    if (/わかりました|Got it/.test(dialog.textContent || "")) {
      dialog.classList.add("zoom-consent-dialog");
    }
  });
}

/** クリック直後に権限を取る。await のあとだとスマホでマイクが拒否されやすい。 */
async function primeMediaPermissions() {
  if (!navigator.mediaDevices?.getUserMedia) return;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: true,
    });
    stream.getTracks().forEach((track) => track.stop());
  } catch {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
    } catch {
      // 拒否されても入室は続ける。画面の「音声をつなぐ」から再試行できる。
    }
  }
}

async function ensureMeetingAudio(
  client: ZoomClient | null,
  root: HTMLElement | null,
  opts: { unmuteSelf: boolean }
): Promise<boolean> {
  if (!client) return false;
  if (!computerAudioJoined(client)) {
    if (!clickToolbarAudio(root)) clickByLabels(JOIN_AUDIO_LABELS);
    await new Promise((resolve) => window.setTimeout(resolve, 1500));
    if (!computerAudioJoined(client)) {
      clickByLabels(["コンピューターでオーディオに接続", "Join with Computer Audio"]);
      await new Promise((resolve) => window.setTimeout(resolve, 400));
    }
  }
  if (!computerAudioJoined(client)) return false;
  if (opts.unmuteSelf && currentUserOf(client)?.muted) {
    try {
      await client.mute?.(false);
    } catch {
      clickByLabels(["ミュート解除", "Unmute"]);
    }
  }
  return computerAudioJoined(client);
}

/** SDK は破棄の約1秒後に内部状態を初期化する。その前に入り直すと二重参加になる。 */
const ZOOM_RELEASE_MS = 1500;
let zoomRelease: Promise<void> = Promise.resolve();

function releaseEmbeddedZoom(client: ZoomClient | null, root: HTMLDivElement | null) {
  if (!client) return zoomRelease;
  const previous = zoomRelease;
  zoomRelease = (async () => {
    await previous;
    const { default: ZoomMtgEmbedded } = await import("@zoom/meetingsdk/embedded");
    try {
      await client.leaveMeeting?.();
    } catch {
      // すでに退出済みでも、クライアントは破棄する
    }
    try {
      ZoomMtgEmbedded.destroyClient();
    } catch {
      // 破棄に失敗しても次の入室は試せるようにする
    }
    root?.replaceChildren();
    await new Promise((resolve) => window.setTimeout(resolve, ZOOM_RELEASE_MS));
  })().catch(() => undefined);
  return zoomRelease;
}

export function ZoomMeeting({
  seminarId,
  scheduledAt,
  durationMinutes,
  seminarType,
  isBooked,
  isSubscriber,
  isFree,
  canHost,
  canJoin = false,
  hasMeeting,
  blockedMessage = null,
}: ZoomMeetingProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const clientRef = useRef<ZoomClient | null>(null);
  const layoutRef = useRef<AppliedLayout>({ sharing: false, pinnedHostId: null });
  const layoutTimerRef = useRef<number | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [status, setStatus] = useState<"idle" | "joining" | "joined">("idle");
  const [error, setError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [audioReady, setAudioReady] = useState(false);

  const teardown = () => {
    const client = clientRef.current;
    clientRef.current = null;
    layoutRef.current = { sharing: false, pinnedHostId: null };
    if (layoutTimerRef.current != null) {
      window.clearTimeout(layoutTimerRef.current);
      layoutTimerRef.current = null;
    }
    setSharing(false);
    setAudioReady(false);
    document.body.classList.remove("zoom-live-open");
    return releaseEmbeddedZoom(client, containerRef.current);
  };

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    const onResize = () => {
      try {
        clientRef.current?.updateVideoOptions?.({
          isResizable: true,
          viewSizes: { default: embeddedViewSize() },
        });
      } catch {
        // サイズ更新に失敗しても配信は続ける
      }
    };
    window.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    return () => {
      clearInterval(t);
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
      void teardown();
    };
    // ページを離れたときだけ破棄する
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (seminarType !== "realtime") return null;
  if (!canHost && !hasMeeting) return null;

  const hasAccess = canHost || canJoin || isBooked || isSubscriber || isFree;
  if (!hasAccess && !blockedMessage) return null;
  if (blockedMessage) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        {blockedMessage}
      </div>
    );
  }

  // 受講者向けの時間ゲート（ホストはいつでも開始可能）
  let isOpen = true;
  let minutesUntilOpen = 0;
  let isEnded = false;
  if (!canHost && scheduledAt) {
    const start = new Date(scheduledAt).getTime();
    const open = start - 30 * 60 * 1000;
    const close = start + durationMinutes * 60 * 1000 + 2 * 60 * 60 * 1000;
    const t = now.getTime();
    isOpen = t >= open && t <= close;
    isEnded = t > close;
    minutesUntilOpen = Math.ceil((open - t) / 60000);
  }

  const connectAudio = async () => {
    await primeMediaPermissions();
    const ready = await ensureMeetingAudio(clientRef.current, containerRef.current, {
      unmuteSelf: canHost,
    });
    setAudioReady(ready);
    return ready;
  };

  const handleJoin = async () => {
    setError(null);
    setStatus("joining");
    // 署名取得より先に権限を取る（ユーザー操作の直後でないとスマホでマイクが使えない）
    await primeMediaPermissions();
    try {
      const res = await fetch("/api/zoom/signature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seminarId, asHost: canHost }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "参加に失敗しました");
        setStatus("idle");
        return;
      }

      const { default: ZoomMtgEmbedded } = await import("@zoom/meetingsdk/embedded");
      // 直前の退出処理が終わるまで待つ
      await teardown();
      const client = ZoomMtgEmbedded.createClient() as unknown as ZoomClient;
      clientRef.current = client;
      const root = containerRef.current;
      if (!root) {
        setError("表示領域の初期化に失敗しました");
        setStatus("idle");
        return;
      }

      setStatus("joined");
      document.body.classList.add("zoom-live-open");
      // モーダルの表示反映を待ってから初期化（非表示のまま初期化すると黒画面になるため）
      await new Promise((r) => setTimeout(r, 50));
      const view = embeddedViewSize();
      // Zoom SDK は init 前だとイベント一覧が未設定で、on() が落ちる
      await client.init({
        zoomAppRoot: root,
        language: "jp-JP",
        patchJsMedia: true,
        leaveOnPageUnload: true,
        customize: {
          video: {
            isResizable: true,
            // speaker と gallery は、この埋め込みで描画が無限更新になり入室直後に落ちる
            defaultViewType: "active",
            viewSizes: { default: view },
          },
        },
      });
      try {
        client.on?.("connection-change", (payload) => {
          const state =
            payload && typeof payload === "object" && "state" in payload
              ? String((payload as { state?: string }).state)
              : "";
          if (state !== "Closed") return;
          if (clientRef.current !== client) return;
          void teardown();
          setStatus("idle");
        });
      } catch {
        // 退出検知が付かなくても入室は続ける
      }
      // SDK の描画中に呼び返さないよう、イベントはまとめて少し後に処理する
      const refreshLayout = () => {
        if (clientRef.current !== client || layoutTimerRef.current != null) return;
        layoutTimerRef.current = window.setTimeout(() => {
          layoutTimerRef.current = null;
          if (clientRef.current !== client) return;
          revealConsentDialog();
          const nextSharing = meetingHasShare(client);
          setSharing(nextSharing);
          setAudioReady(computerAudioJoined(client));
          layoutRef.current = applyLectureLayout(client, layoutRef.current, {
            pinHost: !canHost,
            sharing: nextSharing,
          });
        }, 300);
      };
      try {
        client.on?.("user-added", refreshLayout);
        client.on?.("user-updated", refreshLayout);
        client.on?.("user-removed", refreshLayout);
        client.on?.("peer-share-state-change", refreshLayout);
      } catch {
        // レイアウト補助が付かなくても入室は続ける
      }
      await client.join({
        sdkKey: data.sdkKey,
        signature: data.signature,
        meetingNumber: data.meetingNumber,
        password: data.passcode || "",
        userName: data.userName,
        userEmail: data.userEmail,
      });
      refreshLayout();
      window.setTimeout(refreshLayout, 2000);
      const tryAudio = () => {
        if (clientRef.current !== client) return;
        void ensureMeetingAudio(client, containerRef.current, { unmuteSelf: canHost }).then((ready) => {
          if (clientRef.current === client) setAudioReady(ready);
        });
      };
      // 前の接続処理と重ならない間隔で試す
      window.setTimeout(tryAudio, 800);
      window.setTimeout(tryAudio, 4000);
      window.setTimeout(tryAudio, 8000);
    } catch (e: unknown) {
      void teardown();
      setError(zoomErrorMessage(e));
      setStatus("idle");
    }
  };

  const handleLeave = () => {
    void teardown();
    setStatus("idle");
  };

  const showWaiting = status === "idle" && !isEnded && !canHost && !isOpen;
  const showButton = status !== "joined" && !isEnded && (canHost || isOpen);
  const showEnded = status === "idle" && isEnded;

  return (
    <>
      <div className="space-y-2">
        {showEnded && (
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-center">
            <p className="text-sm text-gray-500">この研修は終了しました</p>
          </div>
        )}

        {showWaiting && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-center">
            <Clock className="mx-auto mb-2 h-6 w-6 text-blue-500" />
            <p className="text-sm font-medium text-blue-700">
              参加ボタンは開始30分前に有効になります
            </p>
            <p className="mt-1 text-xs text-blue-500">あと約{Math.max(minutesUntilOpen, 0)}分</p>
          </div>
        )}

        {showButton && (
          <div className="space-y-2">
            {canHost && (
              <p className="text-xs text-gray-500">
                {hasMeeting
                  ? "ZoomのURLやホストキーは不要です。このボタンからホスト相当で入れます。開始時刻の制限はありません。"
                  : "配信ルームがまだない場合は、開始時に自動で用意します。ZoomのURLやホストキーは使いません。"}
              </p>
            )}
            <Button
              size="lg"
              className="w-full bg-[#2D8CFF] text-white hover:bg-[#2681F2]"
              onClick={handleJoin}
              disabled={status === "joining"}
            >
              {status === "joining" ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  {canHost && !hasMeeting ? "配信ルームを用意しています..." : "接続中..."}
                </>
              ) : (
                <>
                  <Video className="mr-2 h-5 w-5" />
                  {canHost ? "配信を開始する" : "サイト内で参加する"}
                </>
              )}
            </Button>
          </div>
        )}

        {status === "joined" && (
          <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-center text-xs text-green-700">
            配信ウィンドウで視聴中です
          </p>
        )}

        {error && (
          <p className="flex items-center gap-1.5 text-xs text-red-600">
            <AlertTriangle className="h-3.5 w-3.5" />
            {error}
          </p>
        )}
      </div>

      {/* 全画面モーダル（参加時のみ表示・コンテナは常時マウント） */}
      <div
        className={
          status === "joined"
            ? "fixed inset-0 z-[100] flex h-[100dvh] flex-col bg-black p-0 sm:p-3"
            : "hidden"
        }
      >
        <div className="flex items-center justify-between gap-2 px-2 py-1.5 sm:mb-2 sm:px-1">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white">
              {canHost ? "講師（ホスト）として配信中" : "サイト内ライブ配信"}
            </p>
            <p className="hidden truncate text-xs text-white/70 sm:block">
              {sharing
                ? "画面共有中です。共有画面が大きく表示されます。"
                : canHost
                  ? "参加者には講師の顔が大きく表示されます。名前は「講師｜」「視聴者｜」で区別されます。"
                  : "講師の顔が大きく表示されます。名前の先頭が「講師｜」の人が講師です。"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {!audioReady && (
              <button
                type="button"
                onClick={() => {
                  void connectAudio();
                }}
                className="rounded-md bg-[#2D8CFF] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#2681F2]"
              >
                音声をつなぐ
              </button>
            )}
            <button
              onClick={handleLeave}
              className="flex items-center gap-1 rounded-md bg-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
              退出
            </button>
          </div>
        </div>
        <div
          ref={containerRef}
          className="zoom-embed-root relative flex min-h-0 flex-1 items-stretch justify-center overflow-hidden bg-black sm:rounded-lg"
        />
      </div>
    </>
  );
}
