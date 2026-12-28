import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LINE_CONNECT_PATH } from "@/lib/line-connect";

export function LineConnectBanner({
  href = LINE_CONNECT_PATH,
  isInstructor = false,
}: {
  href?: string;
  isInstructor?: boolean;
}) {
  return (
    <Card className="border-[#06C755]/30 bg-[#06C755]/5">
      <CardContent className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-[#06C755]/15 text-[#06C755]">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div>
            <p className="font-semibold text-gray-900">公式LINEとつなぐ</p>
            <p className="mt-0.5 text-sm text-gray-600">
              {isInstructor
                ? "公式LINEの講師メニューに切り替えるため、いまのアカウントへ一度だけ結びます。"
                : "満期案内などを公式LINEで受け取るため、いまのアカウントへ一度だけ結びます。"}
            </p>
          </div>
        </div>
        <Link href={href} className="sm:flex-shrink-0">
          <Button variant="outline" className="border-[#06C755] text-[#06C755] hover:bg-[#06C755]/5">
            公式LINEとつなぐ
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}
