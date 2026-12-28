"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

const MESSAGE =
  "Vアカデミーで講習をやります。視聴者向けのオンライン研修です。\n\n" +
  "日程：https://vars-camp.vercel.app/schedule\n" +
  "料金・登録：https://vars-camp.vercel.app/pricing";

export default function InstructorSharePage() {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(MESSAGE);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-1 flex-col bg-gray-50">
      <main className="flex-1 py-12">
        <div className="mx-auto max-w-xl px-4">
          <p className="text-sm font-semibold text-brand-600">講師向け</p>
          <h1 className="mt-2 text-3xl font-bold text-gray-900">視聴者に薦める</h1>
          <p className="mt-4 text-gray-600 leading-relaxed">
            下の文面をコピーして、サロンの人や受講生に送ってください。報酬つきの紹介ではありません。
          </p>
          <pre className="mt-6 whitespace-pre-wrap rounded-2xl border border-gray-200 bg-white p-5 text-sm leading-relaxed text-gray-800">
            {MESSAGE}
          </pre>
          <Button className="mt-4" onClick={copy}>
            {copied ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
            {copied ? "コピーしました" : "文面をコピー"}
          </Button>
          <div className="mt-8 space-y-2 text-sm">
            <p>
              <Link href="/pricing" className="text-brand-700 underline">
                料金ページ
              </Link>
            </p>
            <p>
              <Link href="/schedule" className="text-brand-700 underline">
                セミナー日程
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
