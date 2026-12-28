import type { Metadata } from "next";
import { LegalDoc } from "@/components/legal/legal-doc";
import { pageTitle } from "@/lib/brand";
import { INSTRUCTOR_LEGAL_UPDATED_AT, getInstructorRules, getInstructorTerms } from "@/lib/legal-content";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: pageTitle("講師向け規約"),
  description: "Vアカデミーの講師向け規約と、予約申請から登壇当日までの利用ガイドです。",
};

export default function InstructorTermsPage() {
  return (
    <LegalDoc
      title="講師向け規約・利用ガイド"
      description="講師登録・予約申請・開催条件と、登壇当日までの案内です。講師申込または予約申請を行った時点で、本規約に同意したものとします。"
      sections={[getInstructorTerms(), getInstructorRules()]}
      altLink={{ href: "/terms", label: "視聴者向け利用規約を見る" }}
      updatedAt={INSTRUCTOR_LEGAL_UPDATED_AT}
    />
  );
}
