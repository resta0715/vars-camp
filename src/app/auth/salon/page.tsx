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
import { AUTH_FAILED_MESSAGE, isLineConnectPath } from "@/lib/line-connect";
import {
  SALON_TEST_EMAIL,
  SALON_TEST_ID,
  SALON_TEST_PASS,
  SALON_TEST_PASSWORD,
} from "@/lib/salon-test-account";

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

function LineIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="#06C755">
      <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63h2.386c.349 0 .63.285.63.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63.349 0 .631.285.631.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
    </svg>
  );
}

function SalonTestLoginForm() {
  const router = useRouter();
  const [testId, setTestId] = useState("");
  const [testPass, setTestPass] = useState("");
  const [testLoading, setTestLoading] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);

  const handleTestLogin = async () => {
    if (testId !== SALON_TEST_ID || testPass !== SALON_TEST_PASS) {
      setTestError("IDまたはパスワードが違います");
      return;
    }

    setTestLoading(true);
    setTestError(null);

    try {
      const supabase = createClient();
      let { error: signInError } = await supabase.auth.signInWithPassword({
        email: SALON_TEST_EMAIL,
        password: SALON_TEST_PASSWORD,
      });

      if (signInError) {
        const res = await fetch("/api/auth/salon-test-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: testId, password: testPass }),
        });
        const data = await res.json();
        if (!res.ok) {
          setTestError(data.error || signInError.message);
          setTestLoading(false);
          return;
        }

        ({ error: signInError } = await supabase.auth.signInWithPassword({
          email: data.email || SALON_TEST_EMAIL,
          password: data.password || SALON_TEST_PASSWORD,
        }));
      }

      if (signInError) {
        setTestError("ログイン失敗: " + signInError.message);
        setTestLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setTestError("通信エラー。もう一度お試しください。");
      setTestLoading(false);
    }
  };

  return (
    <div className="rounded-xl border-2 border-dashed border-brand-300 bg-brand-50 p-4">
      <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-brand-700">
        <KeyRound className="h-3.5 w-3.5" />
        視聴者テストログイン（デモ用）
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
      <p className="mt-2 text-[10px] text-brand-600/80">
        ID/PASS: {SALON_TEST_ID} / {SALON_TEST_PASS}
      </p>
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
    <form onSubmit={handleSubmit} className="space-y-3">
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
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "ログイン"}
      </Button>
    </form>
  );
}

function SalonLoginForm() {
  const searchParams = useSearchParams();
  const isSignup = searchParams.get("mode") === "signup";
  const redirect = searchParams.get("redirect") || "/dashboard";
  const hideLineLogin = isLineConnectPath(redirect);
  const failed = searchParams.get("error") === "auth_failed";
  const [loading, setLoading] = useState<string | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const shownError = oauthError || (failed ? AUTH_FAILED_MESSAGE : null);

  const handleLogin = async (provider: "google" | "line") => {
    setLoading(provider);
    setOauthError(null);
    const supabase = createClient();
    const callbackUrl = `${window.location.origin}/api/auth/callback?redirect=${encodeURIComponent(redirect)}&from=${encodeURIComponent(window.location.pathname)}`;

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

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <Link href="/" className="mx-auto mb-4 flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl gradient-brand">
            <BookOpen className="h-5 w-5 text-white" />
          </div>
          <BrandName className="text-2xl font-bold text-gray-900" />
        </Link>
        <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-brand-100">
          <BookOpen className="h-5 w-5 text-brand-700" />
        </div>
        <CardTitle className="text-xl">
          {isSignup ? "視聴者登録" : "視聴者ログイン"}
        </CardTitle>
        <CardDescription>
          {isSignup
            ? "LINEまたはGoogleで登録します。LINE ID・登録日は自動で保存され、続けて氏名とサロン情報を入力します。"
            : "講習を視聴する方はこちらからログインしてください。"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {shownError && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{shownError}</div>
        )}
        <div className="rounded-lg border border-brand-100 bg-brand-50/60 px-4 py-3 text-sm text-gray-700">
          <p>
            講師として登壇したい方は
            <Link href="/for-instructors/apply" className="mx-1 font-medium text-brand-700 underline">
              講師アンケート
            </Link>
            からお申し込みください。
          </p>
        </div>

        {hideLineLogin && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            ここでは <strong className="font-semibold">Google でログイン</strong> してください。
            LINEログインを押すと別の会員が作られ、いまのアカウントに結びつきません。
          </div>
        )}

        <Button
          variant="outline"
          size="lg"
          className="w-full justify-center gap-3 text-base"
          onClick={() => handleLogin("google")}
          disabled={loading !== null}
        >
          <GoogleIcon />
          {loading === "google" ? "接続中..." : isSignup ? "Google で登録" : "Google でログイン"}
        </Button>

        {!hideLineLogin && (
          <Button
            variant="outline"
            size="lg"
            className="w-full justify-center gap-3 text-base border-[#06C755] text-[#06C755] hover:bg-[#06C755]/5"
            onClick={() => handleLogin("line")}
            disabled={loading !== null}
          >
            <LineIcon />
            {loading === "line" ? "接続中..." : isSignup ? "LINE で登録" : "LINE でログイン"}
          </Button>
        )}

        {!isSignup && (
          <>
            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-gray-200" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-white px-2 text-gray-400">または</span>
              </div>
            </div>
            <EmailPasswordLoginForm redirect={redirect} />
            <SalonTestLoginForm />
          </>
        )}

        <div className="pt-2 text-center">
          {isSignup ? (
            <p className="text-sm text-gray-500">
              すでにアカウントをお持ちですか？{" "}
              <Link href="/auth/salon" className="text-brand-600 hover:underline">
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

        <p className="text-center text-xs text-gray-400">
          続行することで、
          <Link href="/terms" className="underline">利用規約</Link>
          および
          <Link href="/privacy" className="underline">プライバシーポリシー</Link>
          に同意したものとみなされます。
        </p>

        <p className="text-center text-xs text-gray-400">
          運営の方は
          <Link href="/auth/login?redirect=/admin" className="mx-1 underline">
            管理ログイン
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function SalonLoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-brand-100 px-4">
      <Suspense fallback={<div className="text-gray-400">読み込み中...</div>}>
        <SalonLoginForm />
      </Suspense>
    </div>
  );
}
