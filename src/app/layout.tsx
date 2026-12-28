import type { Metadata } from "next";
import "./globals.css";
import { SiteFrame } from "@/components/layout/site-frame";
import { BRAND_NAME } from "@/lib/brand";

export const metadata: Metadata = {
  title: `${BRAND_NAME} | 美容室の経営を学ぶオンライン研修`,
  description:
    "美容室オーナー・スタッフ向けのオンライン研修プラットフォーム。経営戦略、集客、技術、マネジメントを一流の講師から学べます。",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body className="min-h-screen">
        <SiteFrame>{children}</SiteFrame>
      </body>
    </html>
  );
}
