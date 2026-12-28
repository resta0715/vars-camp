"use client";

import { SEMINAR_MAJORS, isOtherMinor, type CategorySelection } from "@/lib/seminar-taxonomy";
import { cn } from "@/lib/utils";

export function CategoryPicker({
  value,
  onChange,
  requireMinors = true,
}: {
  value: CategorySelection;
  onChange: (next: CategorySelection) => void;
  requireMinors?: boolean;
}) {
  const selectedMajors = new Set(value.majorSlugs);
  const selectedMinors = new Set(value.minorSlugs);
  const showOther = value.minorSlugs.some((slug) => isOtherMinor(slug));

  const toggleMajor = (slug: string) => {
    const major = SEMINAR_MAJORS.find((item) => item.slug === slug);
    if (!major) return;
    const nextMajors = selectedMajors.has(slug)
      ? value.majorSlugs.filter((item) => item !== slug)
      : [...value.majorSlugs, slug];
    const allowed = new Set(
      SEMINAR_MAJORS.filter((item) => nextMajors.includes(item.slug)).flatMap((item) =>
        item.minors.map((minor) => minor.slug)
      )
    );
    const nextMinors = value.minorSlugs.filter((item) => allowed.has(item));
    onChange({
      majorSlugs: nextMajors,
      minorSlugs: nextMinors,
      otherText: nextMinors.some((item) => isOtherMinor(item)) ? value.otherText : "",
    });
  };

  const toggleMinor = (slug: string) => {
    const nextMinors = selectedMinors.has(slug)
      ? value.minorSlugs.filter((item) => item !== slug)
      : [...value.minorSlugs, slug];
    onChange({
      ...value,
      minorSlugs: nextMinors,
      otherText: nextMinors.some((item) => isOtherMinor(item)) ? value.otherText : "",
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1.5 text-sm font-medium text-gray-700">
          大カテゴリ {requireMinors ? "*" : ""}
        </p>
        <p className="mb-2 text-xs text-gray-500">複数選べます。先に大カテゴリを選んでください。</p>
        <div className="flex flex-wrap gap-2">
          {SEMINAR_MAJORS.map((major) => {
            const selected = selectedMajors.has(major.slug);
            return (
              <button
                key={major.slug}
                type="button"
                onClick={() => toggleMajor(major.slug)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                  selected
                    ? "border-transparent text-white"
                    : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                )}
                style={selected ? { backgroundColor: major.color } : undefined}
              >
                {major.name}
              </button>
            );
          })}
        </div>
      </div>

      {value.majorSlugs.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-medium text-gray-700">
            小カテゴリ {requireMinors ? "*" : ""}
          </p>
          {SEMINAR_MAJORS.filter((major) => selectedMajors.has(major.slug)).map((major) => (
            <div key={major.slug} className="rounded-lg border border-gray-100 bg-gray-50 p-3">
              <p className="mb-2 text-xs font-semibold text-gray-600">{major.name}</p>
              <div className="flex flex-wrap gap-2">
                {major.minors.map((minor) => {
                  const selected = selectedMinors.has(minor.slug);
                  return (
                    <button
                      key={minor.slug}
                      type="button"
                      onClick={() => toggleMinor(minor.slug)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                        selected
                          ? "border-brand-500 bg-brand-50 text-brand-800"
                          : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                      )}
                    >
                      {minor.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {showOther && (
        <div>
          <label className="mb-1.5 block text-sm font-medium text-gray-700">
            その他の内容 *
          </label>
          <textarea
            value={value.otherText}
            onChange={(e) => onChange({ ...value, otherText: e.target.value })}
            rows={3}
            required
            className="flex w-full rounded-md border border-gray-200 bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-500"
            placeholder="その他・特別講習の内容を書いてください"
          />
          {!value.otherText.trim() && (
            <p className="mt-1 text-xs text-amber-800">「その他」を選んだ場合は記入が必要です。</p>
          )}
        </div>
      )}
    </div>
  );
}
