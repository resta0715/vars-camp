import { pageTitle } from "@/lib/brand";

export const metadata = {
  title: pageTitle("美容師ログイン"),
  description: "美容室・美容師向けのログイン／会員登録ページです。",
};

export default function SalonAuthLayout({ children }: { children: React.ReactNode }) {
  return children;
}
