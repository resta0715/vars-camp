import type { Metadata } from "next";
import Link from "next/link";
import { pageTitle } from "@/lib/brand";

export const metadata: Metadata = {
  title: pageTitle("Vアカデミーについて"),
  description: "美容室の経営を学ぶオンライン研修プラットフォーム、Vアカデミーについて。",
};

export default function AboutPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold tracking-wide text-brand-600">V ACADEMY</p>
          <h1 className="mt-2 text-3xl font-bold text-gray-900">Vアカデミーについて</h1>
          <p className="mt-4 text-sm leading-7 text-gray-700">
            Vアカデミーは、美容室オーナー・店長・スタッフが経営・集客・組織づくりを学ぶオンライン研修の場です。業界に根ざした講師がライブで話し、視聴者は公式サイトから申し込み、当日はサイト内で受講します。
          </p>
          <p className="mt-3 text-sm leading-7 text-gray-700">
            運営は美容室向け製品卸「vars」。旧称は VARS CAMP です。
          </p>
          <ul className="mt-8 space-y-2 text-sm">
            <li>
              <Link href="/for-instructors" className="font-medium text-brand-600 hover:underline">
                講師募集
              </Link>
            </li>
            <li>
              <Link href="/terms" className="font-medium text-brand-600 hover:underline">
                利用規約（視聴者向け）
              </Link>
            </li>
            <li>
              <Link href="/terms/instructor" className="font-medium text-brand-600 hover:underline">
                講師向け規約
              </Link>
            </li>
            <li>
              <Link href="/privacy" className="font-medium text-brand-600 hover:underline">
                プライバシーポリシー
              </Link>
            </li>
          </ul>
        </div>
      </main>
    </div>
  );
}
