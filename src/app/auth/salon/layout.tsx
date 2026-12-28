import { pageTitle } from "@/lib/brand";

export const metadata = {
  title: pageTitle("視聴者ログイン"),
  description: "視聴者向けのログイン／会員登録ページです。",
};

export default function SalonAuthLayout({ children }: { children: React.ReactNode }) {
  return children;
}
