"use client";

import { Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { BookOpen, KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { BrandName } from "@/components/layout/brand-name";
import { LINE_SUPABASE_PROVIDER } from "@/lib/line-auth-provider";
import { AUTH_FAILED_MESSAGE, isInstructorLineConnectPath, isLineConnectPath } from "@/lib/line-connect";
import { instructorPanelPath } from "@/lib/instructor-panel-path";

function GoogleIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

function LineIcon({ fill = "#06C755" }: { fill?: string }) {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill={fill}>
      <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63h2.386c.349 0 .63.285.63.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63.349 0 .631.285.631.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
    </svg>
  );
}

function TestLoginForm() {
  const router = useRouter();
  const [testId, setTestId] = useState("");
  const [testPass, setTestPass] = useState("");
  const [testLoading, setTestLoading] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);

  const handleTestLogin = async () => {
    if (testId !== "1234" || testPass !== "1234") {
      setTestError("IDまたはパスワードが違います");
      return;
    }

    setTestLoading(true);
    setTestError(null);

    const supabase = createClient();
    const email = "nobuo.2.17.93@gmail.com";
    const password = "testlogin1234!";

    try {
      let { error: signInError } = await supabase.auth.signInWithPassword({ email, password });

      if (signInError) {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: "Vars管理者" } },
        });
        if (signUpError) {
          setTestError(
            `ログインできませんでした: ${signInError.message}（新規作成: ${signUpError.message}）`
          );
          setTestLoading(false);
          return;
        }
        ({ error: signInError } = await supabase.auth.signInWithPassword({ email, password }));
        if (signInError) {
          setTestError("ログイン失敗: " + signInError.message);
          setTestLoading(false);
          return;
        }
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setTestError("通信エラー。Google ログインをお試しください。");
      setTestLoading(false);
    }
  };

  return (
    <div className="mt-6 rounded-xl border-2 border-dashed border-orange-300 bg-orange-50 p-4">
      <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-orange-600">
        <KeyRound className="h-3.5 w-3.5" />
        テストログイン（デモ用）
      </p>
      {testError && (
        <div className="mb-2 rounded bg-red-100 px-3 py-1.5 text-xs text-red-700">{testError}</div>
      )}
      <div className="flex gap-2">
        <Input
          placeholder="ID"
          value={testId}
          onChange={(e) => setTestId(e.target.value)}
          className="h-9 bg-white text-sm"
        />
        <Input
          type="password"
          placeholder="PASS"
          value={testPass}
          onChange={(e) => setTestPass(e.target.value)}
          className="h-9 bg-white text-sm"
        />
        <Button
          size="sm"
          onClick={handleTestLogin}
          disabled={testLoading || !testId || !testPass}
          className="shrink-0"
        >
          {testLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "ログイン"}
        </Button>
      </div>
      <p className="mt-2 text-[10px] text-orange-500/80">ID/PASS: 1234 / 1234</p>
    </div>
  );
}

function EmailPasswordLoginForm({ redirect }: { redirect: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setError(signInError.message);
      setLoading(false);
      return;
    }

    router.push(redirect);
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 border-t border-gray-200 pt-4">
      <p className="text-center text-xs font-medium text-gray-500">メールアドレスでログイン</p>
      {error && (
        <div className="rounded bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>
      )}
      <Input
        type="email"
        autoComplete="email"
        placeholder="メールアドレス"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <Input
        type="password"
        autoComplete="current-password"
        placeholder="パスワード"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      <Button type="submit" variant="secondary" className="w-full" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "メールでログイン"}
      </Button>
    </form>
  );
}

function LoginForm() {
  const searchParams = useSearchParams();
  const isSignup = searchParams.get("mode") === "signup";
  const redirectParam = searchParams.get("redirect") || "/dashboard";
  const instructorRedirect = instructorPanelPath(redirectParam);
  const redirect = instructorRedirect || redirectParam;
  const roleParam = searchParams.get("role");
  const isLineConnect = isLineConnectPath(redirect);
  const isInstructorLineConnect = isInstructorLineConnectPath(redirect);
  const wantsInstructorPanel = Boolean(instructorRedirect);
  const failed = searchParams.get("error") === "auth_failed";
  const [loading, setLoading] = useState<string | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const shownError = oauthError || (failed ? AUTH_FAILED_MESSAGE : null);

  const handleLogin = async (provider: "google" | "line") => {
    setLoading(provider);
    setOauthError(null);
    const supabase = createClient();

    const finalRedirect = isSignup ? "/dashboard" : redirect;
    const callbackUrl = `${window.location.origin}/api/auth/callback?redirect=${encodeURIComponent(finalRedirect)}&from=${encodeURIComponent(window.location.pathname)}`;

    const { error } = await supabase.auth.signInWithOAuth(
      provider === "google"
        ? { provider: "google", options: { redirectTo: callbackUrl } }
        : {
            provider: LINE_SUPABASE_PROVIDER,
            options: { redirectTo: callbackUrl, scopes: "openid profile" },
          }
    );
    if (error) {
      setOauthError(error.message || AUTH_FAILED_MESSAGE);
      setLoading(null);
    }
  };

  if (isSignup && roleParam === "instructor") {
    return (
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-xl">講師登録は別の手続きです</CardTitle>
          <CardDescription>
            講師としての登壇希望は、視聴者登録とは別にアンケートで受け付けています。
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-relaxed text-gray-600">
            研修を視聴する方は「視聴者登録」、登壇を希望する講師の方は「講師アンケート」からお進みください。
          </p>
          <Button asChild className="w-full">
            <Link href="/for-instructors/apply">講師アンケートへ</Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link href="/auth/salon?mode=signup">視聴者登録へ</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <Link href="/" className="mx-auto mb-4 flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl gradient-brand">
            <BookOpen className="h-5 w-5 text-white" />
          </div>
          <BrandName className="text-2xl font-bold text-gray-900" />
        </Link>
        <CardTitle className="text-xl">
          {isInstructorLineConnect
            ? "講師アカウントでログイン"
            : isLineConnect
            ? "ログインしてLINEをつなぐ"
            : isSignup
            ? "視聴者登録"
            : wantsInstructorPanel
            ? "講師ログイン"
            : "ログイン"}
        </CardTitle>
        <CardDescription>
          {isInstructorLineConnect
            ? "いつもの講師アカウントで入ってから、LINEをつなぎます。"
            : isLineConnect
            ? "いつものアカウント（Google）で入ってから、公式LINEをつなぎます。"
            : isSignup
            ? "研修を視聴・予約する方用です。Google または LINE で登録できます。"
            : wantsInstructorPanel
            ? "講師パネルを開きます。公式LINEが結びついていれば、LINE でログインしてください。"
            : "Google または LINE で入れます。講師の方は、公式LINEが結びついていれば LINE でも講師パネルに入れます。"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {shownError && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{shownError}</div>
        )}
        {isLineConnect && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            ここでは <strong className="font-semibold">Google でログイン</strong> してください。
            LINEログインを押すと別の会員が作られ、いまのアカウントに結びつきません。
          </div>
        )}
        {isSignup && (
          <div className="rounded-lg border border-brand-100 bg-brand-50/60 px-4 py-3 text-sm text-gray-700">
            <p className="flex items-start gap-2">
              <BookOpen className="mt-0.5 h-4 w-4 flex-shrink-0 text-brand-600" />
              <span>
                ここでの登録は<strong className="font-semibold">視聴者向け</strong>です。
                講師として登壇したい方は
                <Link href="/for-instructors/apply" className="mx-1 font-medium text-brand-700 underline">
                  講師アンケート
                </Link>
                からお申し込みください。
              </span>
            </p>
          </div>
        )}
        {wantsInstructorPanel && !isLineConnect ? (
          <>
            <Button
              size="lg"
              className="w-full justify-center gap-3 bg-[#06C755] text-base text-white hover:bg-[#05b34c]"
              onClick={() => handleLogin("line")}
              disabled={loading !== null}
            >
              <LineIcon fill="#ffffff" />
              {loading === "line" ? "接続中..." : "LINE でログイン"}
            </Button>
            <details className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600">
              <summary className="cursor-pointer font-medium text-gray-700">
                申請時と同じメールの Google で入る
              </summary>
              <p className="mt-2 leading-relaxed">
                別の Google アカウントで入ると、無料の視聴者会員が新しく作られます。講師パネルには、申請時と同じメールのときだけ入れます。
              </p>
              <Button
                variant="outline"
                size="lg"
                className="mt-3 w-full justify-center gap-3 text-base"
                onClick={() => handleLogin("google")}
                disabled={loading !== null}
              >
                <GoogleIcon />
                {loading === "google" ? "接続中..." : "申請時のメールの Google でログイン"}
              </Button>
            </details>
          </>
        ) : (
          <>
            <Button
              variant="outline"
              size="lg"
              className="w-full justify-center gap-3 text-base"
              onClick={() => handleLogin("google")}
              disabled={loading !== null}
            >
              <GoogleIcon />
              {loading === "google" ? "接続中..." : "Google でログイン"}
            </Button>

            {!isLineConnect && (
              <Button
                variant="outline"
                size="lg"
                className="w-full justify-center gap-3 text-base border-[#06C755] text-[#06C755] hover:bg-[#06C755]/5"
                onClick={() => handleLogin("line")}
                disabled={loading !== null}
              >
                <LineIcon />
                {loading === "line" ? "接続中..." : "LINE でログイン"}
              </Button>
            )}
          </>
        )}

        <div className="pt-4 text-center">
          {isSignup ? (
            <p className="text-sm text-gray-500">
              すでにアカウントをお持ちですか？{" "}
              <Link href="/auth/login" className="text-brand-600 hover:underline">
                ログイン
              </Link>
            </p>
          ) : (
            <p className="text-sm text-gray-500">
              アカウントをお持ちでないですか？{" "}
              <Link href="/auth/salon?mode=signup" className="text-brand-600 hover:underline">
                視聴者登録
              </Link>
            </p>
          )}
        </div>

        <p className="text-center text-xs text-gray-400 pt-2">
          続行することで、
          <Link href="/terms" className="underline">利用規約</Link>
          および
          <Link href="/privacy" className="underline">プライバシーポリシー</Link>
          に同意したものとみなされます。
        </p>

        {!isSignup && <EmailPasswordLoginForm redirect={redirect} />}

        <p className="text-center text-xs text-gray-400">
          視聴する方は
          <Link href="/auth/salon" className="mx-1 underline">
            視聴者ログイン
          </Link>
        </p>

        <TestLoginForm />
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-brand-100 px-4">
      <Suspense fallback={<div className="text-gray-400">読み込み中...</div>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
