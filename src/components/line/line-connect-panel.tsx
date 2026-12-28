import Link from "next/link";
import { CheckCircle, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LineConnectButton } from "@/components/line/line-connect-button";
import { lineOaAddUrl } from "@/lib/line-connect";

export function LineConnectPanel({
  connected,
  ok,
  errorMessage,
  isInstructor,
  allowSkip,
  nextHref,
  connectRedirect,
  blockedMessage,
}: {
  connected: boolean;
  ok?: boolean;
  errorMessage?: string | null;
  isInstructor: boolean;
  allowSkip: boolean;
  nextHref: string;
  connectRedirect: string;
  blockedMessage?: string | null;
}) {
  const done = connected || ok === true;
  const oaUrl = lineOaAddUrl();
  const continueLabel = isInstructor ? "講師パネルへ" : "マイページへ";

  return (
    <Card>
      <CardHeader className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#06C755]/10 text-[#06C755]">
          {done ? <CheckCircle className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        </div>
        <CardTitle className="text-xl">
          {done ? "LINEにつながりました" : "公式LINEとつなぐ"}
        </CardTitle>
        <CardDescription>
          {done
            ? isInstructor
              ? "公式LINEの講師メニューに切り替わります。この作業は一度で十分です。"
              : "満期案内などが公式LINEに届くようになりました。この作業は一度で十分です。"
            : isInstructor
              ? "いまの講師アカウントに公式LINEを結びます。名前の照合はしません。"
              : "いまの会員アカウントに公式LINEを結びます。満期案内などが届くようになります。"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {blockedMessage ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {blockedMessage}
          </div>
        ) : done ? (
          <Button asChild className="w-full">
            <Link href={nextHref}>{continueLabel}</Link>
          </Button>
        ) : (
          <>
            {errorMessage && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {errorMessage}
              </div>
            )}
            <p className="text-sm leading-relaxed text-gray-600">
              公式LINEをまだ友だち追加していなければ、先に追加してください。
              そのあと「公式LINEとつなぐ」を押すと、いまログインしているアカウントの上に結びます。
              未ログインのままLINEログインすると、別の会員が作られてしまいます。
            </p>
            {oaUrl && (
              <Button asChild variant="secondary" size="lg" className="w-full">
                <a href={oaUrl} target="_blank" rel="noreferrer">
                  公式LINEを友だち追加
                </a>
              </Button>
            )}
            <LineConnectButton redirect={connectRedirect} />
            {allowSkip && (
              <div className="text-center">
                <Link
                  href={nextHref}
                  className="text-sm font-medium text-gray-500 underline-offset-4 hover:text-gray-800 hover:underline"
                >
                  あとで
                </Link>
              </div>
            )}
            <p className="text-center text-xs text-gray-400">
              つながらないときは運営が管理画面から手で結びます。マイページからもやり直せます。
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
