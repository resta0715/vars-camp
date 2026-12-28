import {
  formatCategoryLabels,
  primaryCategoryColor,
} from "@/lib/seminar-taxonomy";

export function CategoryBadges({
  seminar,
  fallbackName,
  fallbackColor,
}: {
  seminar: {
    major_slugs?: string[] | null;
    minor_slugs?: string[] | null;
    category_other_text?: string | null;
    category?: { name?: string | null; color?: string | null } | { name?: string | null; color?: string | null }[] | null;
  };
  fallbackName?: string | null;
  fallbackColor?: string | null;
}) {
  const joined = Array.isArray(seminar.category) ? seminar.category[0] : seminar.category;
  const labels = formatCategoryLabels({
    major_slugs: seminar.major_slugs,
    minor_slugs: seminar.minor_slugs,
    category_other_text: seminar.category_other_text,
    fallbackName: fallbackName || joined?.name,
  });
  if (labels.length === 0) return null;
  const color = primaryCategoryColor(seminar.major_slugs, fallbackColor || joined?.color || "#9333ea");
  return (
    <div className="flex flex-wrap gap-1">
      {labels.map((label) => (
        <span
          key={label}
          className="inline-block rounded px-2 py-0.5 text-[10px] font-medium text-white"
          style={{ backgroundColor: color }}
        >
          {label}
        </span>
      ))}
    </div>
  );
}
