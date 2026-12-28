import { LaunchJanPanel } from "@/components/admin/launch-jan-panel";
import { pageTitle } from "@/lib/brand";

export const dynamic = "force-dynamic";
export const metadata = { title: pageTitle("1月の日程調整") };

export default function AdminLaunchJanPage() {
  return <LaunchJanPanel />;
}
