import type { Metadata } from "next";
import { JanPublicForm } from "@/components/reserve/jan-public-form";
import { pageTitle } from "@/lib/brand";

export const metadata: Metadata = {
  title: pageTitle("1月の講師日程"),
  description:
    "2027年1月のVアカデミー ライブ講習を、ログインなしで本予約できます。お名前とメールアドレスが必要です。",
};

export default function ReserveJanPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-lg px-4 py-10 sm:px-6">
          <p className="text-sm font-semibold text-brand-600">Vアカデミー 講師の皆様へ</p>
          <h1 className="mt-2 text-3xl font-bold text-gray-900">1月のライブ講習</h1>
          <div className="mt-4 space-y-3 text-gray-600 leading-relaxed">
            <p>ログインは不要です。お名前とメールアドレスを入れて、空いている日時を1つ選んでください。</p>
            <p>
              候補は1月16日、20日、21日、22日、23日、27日、28日、29日、30日です。開始は18時・19時・20時です。
            </p>
            <p>
              この期間は1日1枠です。どなたか1人入った日は、その日のほかの時間も締まります。全体で5枠、先着です。
            </p>
          </div>
          <div className="mt-8 rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
            <JanPublicForm />
          </div>
        </div>
      </main>
    </div>
  );
}
