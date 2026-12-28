import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BookOpen, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { pageTitle } from "@/lib/brand";
import { instructorApplyPath, readInstructorApplyToken } from "@/lib/line-apply-link";
import { JoinStatus } from "./join-status";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle("登録"),
  description:
    "視聴者として学ぶか、講師として教えるかを選んで、Vアカデミーの登録を始めます。",
};

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ line?: string }>;
}) {
  const { line } = await searchParams;
  const token = line?.trim() || "";
  const applyHref = token && readInstructorApplyToken(token) ? instructorApplyPath(token) : null;

  return (
    <div className="flex flex-1 flex-col bg-gray-50">
      <main className="flex-1 py-12 sm:py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <p className="text-sm font-semibold text-brand-600">登録</p>
          <h1 className="mt-2 text-3xl font-bold text-gray-900 sm:text-4xl">はじめる</h1>
          <p className="mt-4 max-w-xl break-keep text-gray-600 leading-relaxed">
            学びたい方と、教えたい方で入り口が違います。
            <br />
            どちらかを選んでください。
          </p>

          <JoinStatus />

          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            <Card className="transition-shadow hover:shadow-md">
              <CardContent className="flex h-full flex-col p-8">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                  <BookOpen className="h-6 w-6" />
                </div>
                <h2 className="mt-5 text-xl font-semibold text-gray-900">視聴者として学ぶ</h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-gray-600">
                  料金プランを見て、会員登録へ進みます。先にログインだけ求められることはありません。
                </p>
                <Button className="mt-6 w-full" size="lg" asChild>
                  <Link href="/pricing">
                    料金・会員登録へ
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="transition-shadow hover:shadow-md">
              <CardContent className="flex h-full flex-col p-8">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-100 text-accent-700">
                  <GraduationCap className="h-6 w-6" />
                </div>
                <h2 className="mt-5 text-xl font-semibold text-gray-900">講師として教える</h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-gray-600">
                  {applyHref
                    ? "この公式LINEから申し込めます。承認後に講師メニューへ切り替わり、アカウントとLINEが結びつきます。"
                    : "先に公式LINEを友だち追加し、トークで「講師登録」と送ってください。届いたページから申し込むと、承認後に講師メニューへ切り替わり、アカウントとLINEが結びつきます。"}
                </p>
                {applyHref ? (
                  <Button className="mt-6 w-full" size="lg" asChild>
                    <Link href={applyHref}>
                      講師アンケートへ
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                ) : (
                  <p className="mt-6 text-sm font-medium text-gray-800">
                    公式LINEのトークに戻って「講師登録」と送る
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <p className="mt-8 text-sm text-gray-500">
            すでに登録済みの方は
            <Link href="/auth/salon" className="mx-1 font-medium text-brand-700 underline">
              ログイン
            </Link>
            からマイページへ進めます。
          </p>
        </div>
      </main>
    </div>
  );
}
