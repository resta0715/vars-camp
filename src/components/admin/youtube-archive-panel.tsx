"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Status = {
  clientConfigured: boolean;
  redirectUri: string;
  channelEmail: string;
  connectedEmail: string | null;
  uploadReady: boolean;
  missingUploadScope: boolean;
  apiEnabled: boolean | null;
  apiDetail: string | null;
  pending: number;
  failed: number;
  lastError: string | null;
  storageReady: boolean;
};

const notices: Record<string, string> = {
  connected: "YouTubeと連携しました。これからのアーカイブは限定公開で上がります。",
  denied: "Googleの許可がキャンセルされました。",
  blocked:
    "Googleがこのアプリをまだ許可していません。OAuth同意画面のテストユーザーに vars.v.akademi@gmail.com を追加してから、もう一度許可してください。",
  state: "連携の確認が切れました。もう一度ボタンを押してください。",
  "wrong-account": "vars.v.akademi@gmail.com で許可してください。",
  "no-refresh": "再アップロードの許可が取れませんでした。Googleアカウントのアプリ連携を外して、もう一度許可してください。",
  "no-upload":
    "メールの許可だけでは保存できません。Googleの画面で YouTube へのアップロード許可にチェックを入れて、もう一度許可してください。",
  save: "連携の保存に失敗しました。",
  failed: "YouTubeとの連携に失敗しました。",
};

export function YoutubeArchivePanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const load = async () => {
    const res = await fetch("/api/youtube/status");
    if (!res.ok) return;
    setStatus((await res.json()) as Status);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const youtube = params.get("youtube");
    if (youtube) setNotice(notices[youtube] || "YouTubeとの連携に失敗しました。");
    void load();
  }, []);

  const retry = async () => {
    setRunning(true);
    await fetch("/api/youtube/upload", { method: "POST" });
    await load();
    setRunning(false);
  };

  const needsReconnect = Boolean(
    status?.clientConfigured &&
      status.storageReady &&
      status.connectedEmail &&
      !status.uploadReady
  );

  return (
    <Card className="mb-6">
      <CardContent className="space-y-3 p-5">
        <div>
          <h2 className="text-base font-semibold text-gray-900">アーカイブの自動アップロード</h2>
          <p className="mt-1 text-sm text-gray-600">
            アーカイブ可能の講習は、終了後に {status?.channelEmail || "vars.v.akademi@gmail.com"} の
            YouTube へ限定公開で上がります。検索には出ません。
          </p>
        </div>

        {notice && (
          <p className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700">
            {notice}
          </p>
        )}

        {!status ? (
          <p className="text-sm text-gray-400">確認しています...</p>
        ) : (
          <>
            {!status.storageReady && (
              <p className="text-sm text-amber-800">
                保存用のテーブルがまだありません。マイグレーション 026 を適用してください。
              </p>
            )}
            {!status.clientConfigured && (
              <div className="space-y-2 text-sm text-gray-700">
                <p>Google Cloud で YouTube Data API を有効にし、OAuth クライアントを作ってから、次を環境変数に入れてください。</p>
                <p>
                  リダイレクト URI: <span className="font-mono text-xs">{status.redirectUri}</span>
                </p>
                <p className="font-mono text-xs">YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET</p>
                <p>または、ダウンロードした client_secret の JSON を secrets フォルダに置いてください。</p>
              </div>
            )}
            {needsReconnect && (
              <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm font-medium text-amber-950">
                  {status.connectedEmail} とはつながっていますが、YouTube へのアップロード権限がありません。このままでは終了後の自動保存は通りません。
                </p>
                <ol className="list-decimal space-y-1 pl-5 text-sm text-amber-950">
                  <li>下のボタンを押す</li>
                  <li>{status.channelEmail} でログインする</li>
                  <li>Google の画面で YouTube へのアップロード許可にチェックを入れて許可する</li>
                </ol>
                <Button asChild>
                  <a href="/api/youtube/connect">アップロード権限を付けてつなぎ直す</a>
                </Button>
              </div>
            )}
            {status.clientConfigured && status.storageReady && status.connectedEmail && status.uploadReady && (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-gray-700">連携中: {status.connectedEmail}</p>
                {(status.pending > 0 || status.failed > 0) && (
                  <Button type="button" size="sm" variant="outline" onClick={retry} disabled={running}>
                    {running ? "上げています..." : "未完了を今すぐ上げる"}
                  </Button>
                )}
                <Button asChild size="sm" variant="outline">
                  <a href="/api/youtube/connect">つなぎ直す</a>
                </Button>
              </div>
            )}
            {status.clientConfigured && status.storageReady && !status.connectedEmail && (
              <div className="space-y-2">
                <p className="text-sm text-gray-700">
                  Google の審査が終わるまでは、テストユーザーに {status.channelEmail} が入っていないと許可できません。
                </p>
                <Button asChild>
                  <a href="/api/youtube/connect">{status.channelEmail} で YouTube を許可する</a>
                </Button>
              </div>
            )}
            {status.apiEnabled === false && (
              <p className="text-sm text-amber-800">
                Google Cloud で YouTube Data API v3 を有効にしてください。
              </p>
            )}
            {status.apiDetail && status.uploadReady && (
              <p className="text-sm text-amber-800">{status.apiDetail}</p>
            )}
            {status.lastError && (
              <p className="text-sm text-amber-800">前回のアップロード: {status.lastError}</p>
            )}
            {(status.pending > 0 || status.failed > 0) && (
              <p className="text-sm text-gray-500">
                待ち: {status.pending}件{status.failed > 0 ? ` / 失敗: ${status.failed}件` : ""}
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
