import { SEMINAR_MAJORS } from "@/lib/seminar-taxonomy";

export default function CategoriesPage() {
  return (
    <div>
      <h1 className="mb-2 text-2xl font-bold text-gray-900">カテゴリ管理</h1>
      <p className="mb-8 text-sm text-gray-600">
        講習は大カテゴリと小カテゴリの二階層です。追加・削除はしません。
      </p>
      <div className="space-y-4">
        {SEMINAR_MAJORS.map((major) => (
          <section key={major.slug} className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="mb-3 flex items-center gap-2">
              <span
                className="inline-block h-3 w-3 rounded-full"
                style={{ backgroundColor: major.color }}
              />
              <h2 className="text-base font-semibold text-gray-900">{major.name}</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {major.minors.map((minor) => (
                <span
                  key={minor.slug}
                  className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs text-gray-700"
                >
                  {minor.name}
                </span>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
