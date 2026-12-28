import Link from "next/link";
import {
  Calendar,
  Play,
  Users,
  TrendingUp,
  Scissors,
  Megaphone,
  MessageCircle,
  ArrowRight,
  Heart,
  Monitor,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PlanGrid } from "@/components/pricing/plan-grid";

// LP はログイン状態に依存しないため完全に静的化し、CDN から即時配信する。
// ヘッダーのログイン表示はクライアント側で解決する。
export const dynamic = "force-static";

const features = [
  {
    icon: Calendar,
    title: "ライブ研修",
    description: "Zoomでリアルタイムに講師と対話しながら学べます。質問もその場で。",
  },
  {
    icon: Play,
    title: "オンデマンド",
    description: "いつでも好きな時間に、過去の研修を視聴。繰り返し学習に最適。",
  },
  {
    icon: Users,
    title: "一流の講師陣",
    description: "業界トップクラスの講師が、経営・技術・集客のすべてを教えます。",
  },
  {
    icon: TrendingUp,
    title: "経営力UP",
    description: "売上・利益・スタッフ育成。サロン経営に必要な全てが学べます。",
  },
];

const categories = [
  { icon: TrendingUp, name: "経営・ビジネス系", color: "bg-red-100 text-red-700" },
  { icon: Megaphone, name: "集客・マーケティング系", color: "bg-orange-100 text-orange-700" },
  { icon: Users, name: "人材・組織系", color: "bg-yellow-100 text-yellow-700" },
  { icon: MessageCircle, name: "接客・コミュニケーション系", color: "bg-green-100 text-green-700" },
  { icon: Heart, name: "健康・美容知識系", color: "bg-cyan-100 text-cyan-700" },
  { icon: Monitor, name: "デジタル・クリエイティブ系", color: "bg-purple-100 text-purple-700" },
  { icon: Sparkles, name: "自己成長・ライフスタイル系", color: "bg-violet-100 text-violet-700" },
  { icon: Scissors, name: "美容技術系", color: "bg-gray-100 text-gray-800" },
];

export default function LandingPage() {
  return (
    <div className="flex flex-1 flex-col">

      {/* Hero */}
      <section className="relative overflow-hidden gradient-hero">
        <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />
        <div className="relative mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              美容室の経営を、
              <br />
              <span className="text-brand-200">もっと強くする。</span>
            </h1>
            <p className="mt-6 text-lg leading-8 text-brand-100">
              経営戦略、集客、技術、マネジメント ——
              <br className="hidden sm:block" />
              一流の講師陣から、オンラインでいつでも学べる研修プラットフォーム。
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link href="/auth/salon?mode=signup">
                <Button size="xl" className="bg-white text-brand-700 hover:bg-brand-50 shadow-lg">
                  無料で始める
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
              <Link href="/schedule">
                <Button size="xl" variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white">
                  <Calendar className="mr-2 h-5 w-5" />
                  スケジュールを見る
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-gray-900">
              Vアカデミーの特徴
            </h2>
            <p className="mt-3 text-gray-500">
              美容室の成長に必要な学びを、すべて Vアカデミーで。
            </p>
          </div>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <Card key={feature.title} className="text-center hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-brand-100">
                    <feature.icon className="h-7 w-7 text-brand-600" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-gray-900">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm text-gray-500">
                    {feature.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-gray-900">研修カテゴリ</h2>
            <p className="mt-3 text-gray-500">
              あなたのサロンに必要なテーマが見つかります。
            </p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <div
                key={cat.name}
                className="flex items-center gap-4 rounded-xl border border-gray-100 bg-gray-50 p-5 hover:bg-white hover:shadow-sm transition-all"
              >
                <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${cat.color}`}>
                  <cat.icon className="h-6 w-6" />
                </div>
                <span className="text-base font-medium text-gray-800">
                  {cat.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-gray-900">料金プラン</h2>
            <p className="mt-3 text-gray-500">
              アカウント登録は無料。無制限プランなら講習に何度でも参加できます。
            </p>
          </div>
          <div className="mt-12">
            <PlanGrid />
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="gradient-hero py-16">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-white">
            まずは無料で体験してみませんか？
          </h2>
          <p className="mt-4 text-lg text-brand-100">
            登録は30秒。Google または LINE アカウントですぐに始められます。
          </p>
          <Link href="/auth/salon?mode=signup" className="mt-8 inline-block">
            <Button size="xl" className="bg-white text-brand-700 hover:bg-brand-50 shadow-lg">
              無料会員登録
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>
      </section>

    </div>
  );
}
