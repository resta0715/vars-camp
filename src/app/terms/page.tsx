import type { Metadata } from "next";
import { LegalDoc } from "@/components/legal/legal-doc";
import { pageTitle } from "@/lib/brand";
import { viewerRules, viewerTerms } from "@/lib/legal-content";

export const metadata: Metadata = {
  title: pageTitle("利用規約・視聴ガイド"),
  description: "Vアカデミーの視聴者向け利用規約と、申込みから当日までの視聴ガイドです。",
};

export default function TermsPage() {
  return (
    <LegalDoc
      title="利用規約・視聴ガイド（視聴者向け）"
      description="講習の探し方、公式LINEでの案内、当日の視聴までをまとめた案内です。視聴者登録・講習申込み・視聴を始めた時点で、本規約に同意したものとします。"
      sections={[viewerTerms, viewerRules]}
      altLink={{ href: "/terms/instructor", label: "講師向け規約・利用ガイドを見る" }}
    />
  );
}
