import { PlanGrid } from "@/components/pricing/plan-grid";
import { pageTitle } from "@/lib/brand";

export const metadata = {
  title: pageTitle("料金プラン"),
};

export default function PricingPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 bg-gray-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900 sm:text-4xl">料金プラン</h1>
            <p className="mt-3 text-gray-500">
              2027年2月までは、どのプランも無料です。月払いは3月から課金。OPEN特別は2027年3月〜2月末の1年分です。OPEN特別と通常年払いは、どちらも年払いの自動更新です。
            </p>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-gray-500">
              年払いのプラン変更・解約は、登録日から起算した満期の前月までです。満期の2ヶ月前に公式LINEでお知らせします。無料期間中の解約なら、請求は発生しません。
            </p>
          </div>
          <div className="mt-12">
            <PlanGrid checkout />
          </div>
        </div>
      </main>
    </div>
  );
}
