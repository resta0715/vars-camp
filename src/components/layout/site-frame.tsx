"use client";

import { usePathname } from "next/navigation";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";

function isBarePath(pathname: string): boolean {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/auth/login" ||
    pathname.startsWith("/auth/login/") ||
    pathname === "/auth/salon" ||
    pathname.startsWith("/auth/salon/")
  );
}

export function SiteFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  if (isBarePath(pathname)) return children;

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <div className="flex flex-1 flex-col">{children}</div>
      <Footer />
    </div>
  );
}
