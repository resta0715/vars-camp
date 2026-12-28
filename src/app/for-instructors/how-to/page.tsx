import Link from "next/link";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/brand";
import { instructorSimultaneousHowToClause } from "@/lib/academy-schedule";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: pageTitle("講座の進め方"),
  description: "Vアカデミー講師向け。予約申請から登壇当日まで、ログインとZoom日程の入れ方。",
};

const LOGIN_URL = "https://vars-camp.vercel.app/auth/login?redirect=/instructor";
const PANEL_URL = "https://vars-camp.vercel.app/instructor";
const AVAIL_URL = "https://vars-camp.vercel.app/instructor/availability";
const NEW_URL = "https://vars-camp.vercel.app/instructor/seminars/new";
const TERMS_URL = "/terms/instructor";

const steps = [
  {
    n: "1",
    title: "ログインする",
    body: "パソコンでもスマホでも大丈夫です。下のログイン画面を開き、まず LINE で入ってください。公式LINEが講師アカウントに結びついていれば、講師パネルが開きます。申請時と同じメールの Google でも入れます。別の Google では無料の視聴者会員になります。",
    href: LOGIN_URL,
    hrefLabel: "講師ログインを開く",
  },
  {
    n: "2",
    title: "講師パネルを開く",
    body: "上のメニューに「講師パネル」が出ます。ここが講師の作業場です。日程と講習は、すべてここから入れます。",
    href: PANEL_URL,
    hrefLabel: "講師パネル",
  },
  {
    n: "3",
    title: "入れる曜日・時間を決める",
    body: "講師パネルの「公開枠」を開きます。未設定のままでも、水曜から土曜の 18時・19時・20時に申請できます。曜日を絞るときだけ、公開枠を登録してください。日曜・月曜・火曜は閉講です。",
    href: AVAIL_URL,
    hrefLabel: "公開枠",
  },
  {
    n: "4",
    title: "講習を申請する",
    body: "講師パネルの「講習を申請する」を開きます。大カテゴリ、小カテゴリ、希望日、開始時刻、タイトルを入れます。「その他・特別講習」を選んだときは内容の記入が必要です。日付は水曜〜土曜、開始は 18時・19時・20時のいずれかです。同じ日に同じ小カテゴリは取れません。大カテゴリが同じでも構いません。講師1人はその日に1件です。__QUOTA__講習開始から60分たつと、その1件は終わり、講習日の間が15日以上空いていれば次を入れられます。申請しただけでは開催は確定しません。事務局の承認をもって正式に確定します。申請後も、講師パネルからタイトルと説明を直せます。",
    href: NEW_URL,
    hrefLabel: "講習を申請する",
  },
  {
    n: "5",
    title: "Zoomは自動で用意される",
    body: "ミーティングIDは自分で発行しなくて大丈夫です。申請すると、Vアカデミー側で Zoom を自動作成します。受講者は Zoom のURLではなく、Vアカデミーの講習ページから入ります。URLの転送による無断視聴を防ぐためです。",
  },
  {
    n: "6",
    title: "当日は「配信を開始する」を押す",
    body: "講師パネルの「今後の講習」または「本日のライブ講習」から該当の講習を開き、「配信を開始する」を押します。公開の講習ページからも同じボタンでホスト相当で入れます。開始30分前を待つ必要はありません。ZoomのURLやホストキーは使いません。受講者は同じ講習ページの「サイト内で参加する」から入ります。他の講師のライブ講習も、公開ページの同じボタンから参加できます。担当でない会ではホストにはなりません。開始時に講習の目的と質問方法を案内し、予定時間に沿って進めます。変更やキャンセルが必要になったら、すぐに事務局へ連絡してください。",
    href: PANEL_URL,
    hrefLabel: "講師パネル",
  },
];

export default function InstructorHowToPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 bg-gray-50 py-12">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <p className="text-sm font-semibold text-brand-600">講師向け</p>
          <h1 className="mt-2 text-3xl font-bold text-gray-900">講座の進め方</h1>
          <p className="mt-4 text-gray-600 leading-relaxed">
            申請から登壇当日までの案内です。講習を出すには、公開枠の確認と、講習の申請が必要です。所要は最初の1本で10分程度です。申請だけでは開催は確定しません。事務局の承認で確定します。
          </p>
          <div className="mt-6 rounded-2xl border border-brand-100 bg-white p-6">
            <h2 className="text-xl font-bold text-gray-900">1月の日程は、ログインなしで本予約できます</h2>
            <p className="mt-3 text-gray-600 leading-relaxed">
              2027年1月16日、20〜23日、27〜30日です。開始は18時・19時・20時。この期間は1日1枠で、1人入った日は締まります。全体5枠、先着です。
            </p>
            <Link href="/reserve/jan" className="mt-4 inline-flex text-sm font-medium text-brand-700 underline">
              1月の日程を予約する →
            </Link>
          </div>

          <ol className="mt-10 space-y-6">
            {steps.map((step) => (
              <li key={step.n} className="rounded-2xl border border-gray-200 bg-white p-6">
                <p className="text-sm font-semibold text-brand-600">手順 {step.n}</p>
                <h2 className="mt-1 text-xl font-bold text-gray-900">{step.title}</h2>
                <p className="mt-3 text-gray-600 leading-relaxed">
                  {step.body.replace("__QUOTA__", instructorSimultaneousHowToClause())}
                </p>
                {step.href && (
                  <Link
                    href={step.href}
                    className="mt-4 inline-flex text-sm font-medium text-brand-700 underline"
                  >
                    {step.hrefLabel} →
                  </Link>
                )}
              </li>
            ))}
          </ol>

          <section className="mt-12">
            <h2 className="text-xl font-bold text-gray-900">予約受付と講習案内</h2>
            <p className="mt-3 text-gray-600 leading-relaxed">
              講師の予約は半月ごとにまとめて受け付けます。視聴者への公式LINE案内の3ヶ月前に始まり、案内の前日に終わります。例として、2027年2月1〜15日は2026年10月1日から12月31日まで予約でき、2027年1月1日に案内します。
            </p>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-gray-200 bg-white">
              <table className="w-full min-w-[32rem] text-left text-sm text-gray-700">
                <thead className="bg-gray-50 text-gray-900">
                  <tr>
                    <th className="px-4 py-3 font-semibold">講習区分</th>
                    <th className="px-4 py-3 font-semibold">開催日</th>
                    <th className="px-4 py-3 font-semibold">講師の予約受付</th>
                    <th className="px-4 py-3 font-semibold">公式LINEで案内</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-gray-100">
                    <td className="px-4 py-3">前半</td>
                    <td className="px-4 py-3">1日〜15日</td>
                    <td className="px-4 py-3">前月1日の3ヶ月前〜前日</td>
                    <td className="px-4 py-3">前月1日から</td>
                  </tr>
                  <tr className="border-t border-gray-100">
                    <td className="px-4 py-3">後半</td>
                    <td className="px-4 py-3">16日〜月末</td>
                    <td className="px-4 py-3">前月16日の3ヶ月前〜前日</td>
                    <td className="px-4 py-3">前月16日から</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-10 rounded-2xl border border-gray-200 bg-white p-6">
            <h2 className="text-xl font-bold text-gray-900">講習の内容と資料の扱い</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-gray-600 leading-relaxed">
              <li>サロンの実務に役立つ内容にします。商品紹介では、使い方や注意点も伝えてください</li>
              <li>根拠のない効果の断定、誇大な説明、誹謗中傷は禁止です</li>
              <li>第三者の画像・動画・音楽・文章は、配信・録画・公開の範囲に応じて必要な許諾を得て使います</li>
              <li>自作資料の著作権は原則として講師に帰属します。事務局は配信・告知・記録・アーカイブ提供に必要な範囲で使用します</li>
              <li>録画する場合があります。公開条件は講習ごとに案内します</li>
              <li>視聴者情報の無断公開は禁止です。直接の販売や勧誘は、事前に事務局の承認が必要です</li>
            </ul>
          </section>

          <section className="mt-10 rounded-2xl border border-gray-200 bg-white p-6">
            <h2 className="text-xl font-bold text-gray-900">登壇前に確認すること</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-gray-600 leading-relaxed">
              <li>受付期間内に申請し、事務局からの予約完了通知を確認する</li>
              <li>講師パネルから「配信を開始する」を押し、音声・映像・資料共有を確認する</li>
              <li>変更やキャンセルは、すぐに事務局へ連絡する</li>
            </ul>
            <p className="mt-4 text-sm text-gray-600">
              詳細は
              <Link href={TERMS_URL} className="mx-1 font-medium text-brand-700 underline">
                講師向け規約・利用ガイド
              </Link>
              をご確認ください。ご不明な点はVアカデミー運営事務局までお願いします。
            </p>
          </section>

          <div className="mt-10 rounded-2xl bg-gray-900 px-6 py-6 text-white">
            <p className="font-semibold">Zoom について</p>
            <p className="mt-2 text-sm leading-relaxed text-gray-200">
              講師が Zoom を新規発行する必要はありません。受講者にも Zoom URL は渡しません。
              講習ページから入ってもらう運用です。うまく自動作成されないときだけ、運営に連絡してください。
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
