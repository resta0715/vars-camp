import nextDynamic from "next/dynamic";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { InstructorApplicationFormSkeleton } from "@/components/instructors/instructor-application-form-skeleton";
import { pageTitle } from "@/lib/brand";
import { readInstructorApplyToken } from "@/lib/line-apply-link";
import { bindOfficialLineWithoutMenuChange } from "@/lib/line-followers";
import { roleUsesInstructorMenu, syncLineMenuByProfile } from "@/lib/line-menu";
import { createClient } from "@/lib/supabase/server";

const InstructorApplicationForm = nextDynamic(
  () =>
    import("@/components/instructors/instructor-application-form").then((mod) => ({
      default: mod.InstructorApplicationForm,
    })),
  { loading: () => <InstructorApplicationFormSkeleton /> }
);

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle("講師様アンケート"),
  description:
    "講師登壇希望者向けのアンケートです。視聴者登録とは別の手続きで、運営承認後に講師として公開されます。",
};

export default async function InstructorApplyPage({
  searchParams,
}: {
  searchParams: Promise<{ line?: string }>;
}) {
  const { line } = await searchParams;
  const linked = line ? readInstructorApplyToken(line) : null;
  let accountNote: string | null = null;
  if (linked) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const bound = await bindOfficialLineWithoutMenuChange({
          lineUserId: linked.lineUserId,
          profileId: user.id,
        });
        if (bound.ok && bound.changed && roleUsesInstructorMenu(bound.role)) {
          await syncLineMenuByProfile(user.id);
        }
        if (bound.ok && roleUsesInstructorMenu(bound.role)) {
          accountNote = "ログイン中の講師アカウントと、この公式LINEを結びました。";
        } else if (bound.ok) {
          accountNote =
            "ログイン中のアカウントと、この公式LINEを結びました。メニューは承認後に講師用へ切り替わります。それまでは視聴者メニューです。";
        }
      }
    } catch (error) {
      console.error("[line apply bind]", error instanceof Error ? error.message : "failed");
    }
  }

  return (
    <div className="flex flex-1 flex-col bg-gray-50">
      <main className="flex-1 py-10 sm:py-14">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <Link
            href="/for-instructors"
            className="mb-6 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-brand-600"
          >
            <ArrowLeft className="h-4 w-4" />
            講師募集ページへ戻る
          </Link>
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
              <ClipboardList className="h-6 w-6" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Vアカデミー 講師様アンケート</h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-gray-600">
              登壇を希望される講師の方専用です。
              <strong className="font-medium text-gray-800">視聴者登録（講習の視聴）とは別</strong>
              のお手続きで、内容確認後に運営が承認します。送信時に講師向け規約への同意が必要です。
            </p>
            <p className="mx-auto mt-2 max-w-xl text-xs text-gray-500">
              公式LINEのトークで「講師登録」と送って届いたページから申し込みます。ログインは不要です。
            </p>
          </div>
          {linked && line ? (
            <>
              <p className="mb-6 rounded-lg border border-[#06C755]/30 bg-[#06C755]/5 px-4 py-3 text-sm leading-relaxed text-gray-700">
                この公式LINEから申し込んでいます。承認後に講師メニューへ切り替わり、記入したメールアドレスのアカウントと結びつきます。
                {accountNote ? <span className="mt-2 block">{accountNote}</span> : null}
              </p>
              <InstructorApplicationForm lineToken={line} />
            </>
          ) : (
            <Card>
              <CardContent className="p-6 text-sm leading-relaxed text-gray-700">
                <p className="font-medium text-gray-900">公式LINEから開いてください</p>
                <p className="mt-2">
                  先にVアカデミーの公式LINEを友だち追加し、トークに「講師登録」と送ってください。届いたページが、そのLINEと結びついた申込です。
                </p>
                <p className="mt-2">
                  承認されるとメニューが講師用に切り替わります。そのあとサイトへは、公式LINEが結びついていれば LINE でも入れます。
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
