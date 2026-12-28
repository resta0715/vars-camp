import { JanSlotPicker } from "@/components/invite/jan-slot-picker";
import { pageTitle } from "@/lib/brand";

export const dynamic = "force-dynamic";
export const metadata = { title: pageTitle("1月の日程調整") };

export default async function JanInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-lg px-4 py-10 sm:px-6">
          <p className="text-sm font-semibold text-brand-600">Vアカデミー 講師の皆様へ</p>
          <h1 className="mt-2 text-3xl font-bold text-gray-900">1月のライブ講習</h1>
          <p className="mt-4 text-gray-600 leading-relaxed">
            1月16日から始めるライブ講習の日程調整です。ご都合のよい日時を、1つ選んでください。すでに調整済みの日付は選べません。
          </p>
          <div className="mt-8 rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
            <JanSlotPicker token={token} />
          </div>
        </div>
      </main>
    </div>
  );
}
