import type { Metadata } from "next";
import { pageTitle } from "@/lib/brand";
import { LEGAL_OPERATOR, LEGAL_UPDATED_AT } from "@/lib/legal-content";

export const metadata: Metadata = {
  title: pageTitle("プライバシーポリシー"),
  description: "Vアカデミーにおける個人情報の取り扱いです。",
};

const sections = [
  {
    title: "1. 取得する情報",
    body: [
      "氏名、メールアドレス、電話番号、所属サロン、所在地、プロフィール写真、業種・SNS情報など、登録・講師申込・講習申込みに必要な情報を取得します。",
      "決済に関する情報は Stripe が処理し、講習配信に関する接続情報は Zoom 等の配信基盤が処理します。",
    ],
  },
  {
    title: "2. 利用目的",
    body: [
      "登録情報は、講習運営、連絡、サポート、本人確認、講師公開、料金請求、およびサービス改善に必要な範囲で取り扱います。",
    ],
  },
  {
    title: "3. 第三者提供",
    body: [
      "法令に基づく場合、または決済・配信・本人確認のために必要な業務委託先へ提供する場合を除き、本人の同意なく第三者へ提供しません。",
      "講師は、講習で知り得た視聴者の氏名、所属、相談内容、チャット内容その他の非公開情報を、本人の同意なく外部に開示してはいけません。",
    ],
  },
  {
    title: "4. 保管と安全管理",
    body: [
      "運営は、登録情報の漏えい、滅失、改ざんを防ぐため、アクセス制限その他必要かつ適切な措置を講じます。",
    ],
  },
  {
    title: "5. 開示・訂正・削除",
    body: [
      "ご自身の登録情報について、開示、訂正、利用停止または削除を希望される場合は、運営事務局までご連絡ください。",
    ],
  },
  {
    title: "6. 改定",
    body: [
      "運営はサービス内容に応じて本ポリシーを改定し、重要な変更は公式サイトなどで案内します。",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold tracking-wide text-brand-600">V ACADEMY</p>
          <h1 className="mt-2 text-3xl font-bold text-gray-900">プライバシーポリシー</h1>
          <p className="mt-3 text-sm leading-7 text-gray-600">
            Vアカデミーは、講習運営に必要な範囲で個人情報を取り扱います。
          </p>
          <p className="mt-2 text-xs text-gray-500">
            制定日 {LEGAL_UPDATED_AT}　運営 {LEGAL_OPERATOR}
          </p>
          <div className="mt-10 space-y-8">
            {sections.map((section) => (
              <section key={section.title}>
                <h2 className="text-base font-semibold text-gray-900">{section.title}</h2>
                {section.body.map((paragraph) => (
                  <p key={paragraph} className="mt-2 text-sm leading-7 text-gray-700">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
