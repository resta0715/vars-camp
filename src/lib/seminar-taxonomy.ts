export type SeminarMajor = {
  slug: string;
  name: string;
  color: string;
  icon: string;
  sortOrder: number;
  minors: SeminarMinor[];
};

export type SeminarMinor = {
  slug: string;
  name: string;
  majorSlug: string;
};

export type CategorySelection = {
  majorSlugs: string[];
  minorSlugs: string[];
  otherText: string;
};

export const OTHER_MINOR_SLUG = "other-special";
export const MOCK_SEMINAR_ID = "36c6e7aa-2a3d-4b09-87f9-5cc23c451c8c";

export const SEMINAR_MAJORS: SeminarMajor[] = [
  {
    slug: "major-business",
    name: "経営・ビジネス系",
    color: "#dc2626",
    icon: "TrendingUp",
    sortOrder: 1,
    minors: [
      { slug: "strategy", name: "経営戦略", majorSlug: "major-business" },
      { slug: "finance", name: "財務・会計", majorSlug: "major-business" },
      { slug: "tax", name: "税務・節税", majorSlug: "major-business" },
      { slug: "funding", name: "資金調達・補助金", majorSlug: "major-business" },
      { slug: "startup", name: "開業・独立", majorSlug: "major-business" },
      { slug: "new-business", name: "新規事業開発", majorSlug: "major-business" },
      { slug: "store-ops", name: "店舗運営", majorSlug: "major-business" },
    ],
  },
  {
    slug: "major-marketing",
    name: "集客・マーケティング系",
    color: "#ea580c",
    icon: "Megaphone",
    sortOrder: 2,
    minors: [
      { slug: "marketing", name: "マーケティング", majorSlug: "major-marketing" },
      { slug: "new-customers", name: "新規集客", majorSlug: "major-marketing" },
      { slug: "sns", name: "SNS活用", majorSlug: "major-marketing" },
      { slug: "web", name: "WEB集客", majorSlug: "major-marketing" },
      { slug: "line", name: "LINE活用", majorSlug: "major-marketing" },
      { slug: "branding", name: "ブランディング", majorSlug: "major-marketing" },
      { slug: "ads", name: "広告・販促", majorSlug: "major-marketing" },
      { slug: "repeat", name: "リピート戦略", majorSlug: "major-marketing" },
      { slug: "sales", name: "セールス・販売", majorSlug: "major-marketing" },
    ],
  },
  {
    slug: "major-people",
    name: "人材・組織系",
    color: "#ca8a04",
    icon: "Users",
    sortOrder: 3,
    minors: [
      { slug: "management", name: "マネジメント", majorSlug: "major-people" },
      { slug: "leadership", name: "リーダーシップ", majorSlug: "major-people" },
      { slug: "staff-development", name: "人材育成", majorSlug: "major-people" },
      { slug: "recruiting", name: "求人・採用", majorSlug: "major-people" },
      { slug: "labor-law", name: "労務・法律", majorSlug: "major-people" },
      { slug: "coaching", name: "コーチング", majorSlug: "major-people" },
      { slug: "team-building", name: "チームビルディング", majorSlug: "major-people" },
    ],
  },
  {
    slug: "major-hospitality",
    name: "接客・コミュニケーション系",
    color: "#16a34a",
    icon: "MessageCircle",
    sortOrder: 4,
    minors: [
      { slug: "hospitality", name: "接客・ホスピタリティ", majorSlug: "major-hospitality" },
      { slug: "counseling", name: "カウンセリング", majorSlug: "major-hospitality" },
      { slug: "communication", name: "コミュニケーション", majorSlug: "major-hospitality" },
      { slug: "psychology", name: "心理学", majorSlug: "major-hospitality" },
      { slug: "presentation", name: "プレゼンテーション", majorSlug: "major-hospitality" },
      { slug: "manners", name: "ビジネスマナー", majorSlug: "major-hospitality" },
    ],
  },
  {
    slug: "major-health",
    name: "健康・美容知識系",
    color: "#0891b2",
    icon: "Heart",
    sortOrder: 5,
    minors: [
      { slug: "nutrition", name: "栄養学", majorSlug: "major-health" },
      { slug: "inner-beauty", name: "インナービューティー", majorSlug: "major-health" },
      { slug: "preventive", name: "予防医学・健康管理", majorSlug: "major-health" },
      { slug: "sleep", name: "睡眠", majorSlug: "major-health" },
      { slug: "body-care", name: "運動・身体ケア", majorSlug: "major-health" },
      { slug: "mental", name: "メンタルヘルス", majorSlug: "major-health" },
      { slug: "aging", name: "エイジングケア", majorSlug: "major-health" },
      { slug: "hair-scalp-science", name: "毛髪・頭皮科学", majorSlug: "major-health" },
      { slug: "dermatology", name: "皮膚科学", majorSlug: "major-health" },
      { slug: "cosmetics", name: "化粧品・成分知識", majorSlug: "major-health" },
      { slug: "womens-health", name: "女性の健康", majorSlug: "major-health" },
    ],
  },
  {
    slug: "major-digital",
    name: "デジタル・クリエイティブ系",
    color: "#7c3aed",
    icon: "Monitor",
    sortOrder: 6,
    minors: [
      { slug: "ai", name: "AI活用", majorSlug: "major-digital" },
      { slug: "it-dx", name: "IT・DX", majorSlug: "major-digital" },
      { slug: "photo-video", name: "写真・動画", majorSlug: "major-digital" },
      { slug: "design", name: "デザイン", majorSlug: "major-digital" },
      { slug: "color-fashion", name: "色彩・ファッション", majorSlug: "major-digital" },
    ],
  },
  {
    slug: "major-lifestyle",
    name: "自己成長・ライフスタイル系",
    color: "#9333ea",
    icon: "Sparkles",
    sortOrder: 7,
    minors: [
      { slug: "mindset", name: "マインドセット", majorSlug: "major-lifestyle" },
      { slug: "career", name: "キャリア形成", majorSlug: "major-lifestyle" },
      { slug: "assets", name: "資産形成・金融知識", majorSlug: "major-lifestyle" },
      { slug: "time-management", name: "時間管理", majorSlug: "major-lifestyle" },
      { slug: OTHER_MINOR_SLUG, name: "その他・特別講習", majorSlug: "major-lifestyle" },
    ],
  },
  {
    slug: "major-technique",
    name: "美容技術系",
    color: "#111827",
    icon: "Scissors",
    sortOrder: 8,
    minors: [
      { slug: "cut", name: "カット", majorSlug: "major-technique" },
      { slug: "hair-color", name: "ヘアカラー", majorSlug: "major-technique" },
      { slug: "bleach-design", name: "ブリーチ・デザインカラー", majorSlug: "major-technique" },
      { slug: "perm", name: "パーマ", majorSlug: "major-technique" },
      { slug: "straight", name: "縮毛矯正・ストレート", majorSlug: "major-technique" },
      { slug: "hair-quality", name: "髪質改善・トリートメント", majorSlug: "major-technique" },
      { slug: "head-spa", name: "ヘッドスパ", majorSlug: "major-technique" },
      { slug: "hair-growth", name: "育毛・頭皮ケア", majorSlug: "major-technique" },
      { slug: "arrange", name: "ヘアセット・アレンジ", majorSlug: "major-technique" },
      { slug: "mens-barber", name: "メンズ美容・バーバー", majorSlug: "major-technique" },
      { slug: "makeup", name: "メイク", majorSlug: "major-technique" },
      { slug: "kitsuke", name: "着付け", majorSlug: "major-technique" },
      { slug: "eyelash", name: "アイラッシュ・アイブロウ", majorSlug: "major-technique" },
      { slug: "nail", name: "ネイル", majorSlug: "major-technique" },
      { slug: "esthetic", name: "エステ・フェイシャル", majorSlug: "major-technique" },
    ],
  },
];

const MAJOR_BY_SLUG = new Map(SEMINAR_MAJORS.map((major) => [major.slug, major]));
const MINOR_BY_SLUG = new Map(
  SEMINAR_MAJORS.flatMap((major) => major.minors.map((minor) => [minor.slug, minor] as const))
);

export function majorBySlug(slug: string): SeminarMajor | undefined {
  return MAJOR_BY_SLUG.get(slug);
}

export function minorBySlug(slug: string): SeminarMinor | undefined {
  return MINOR_BY_SLUG.get(slug);
}

export function isOtherMinor(slug: string): boolean {
  if (slug === OTHER_MINOR_SLUG) return true;
  const minor = MINOR_BY_SLUG.get(slug);
  return Boolean(minor?.name.includes("その他"));
}

export function uniqueSlugs(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const slug = value.trim();
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    out.push(slug);
  }
  return out;
}

export function parseCategorySelection(input: {
  major_slugs?: unknown;
  minor_slugs?: unknown;
  category_other_text?: unknown;
  other_text?: unknown;
}): CategorySelection {
  return {
    majorSlugs: uniqueSlugs(input.major_slugs),
    minorSlugs: uniqueSlugs(input.minor_slugs),
    otherText: String(input.category_other_text ?? input.other_text ?? "").trim(),
  };
}

export function selectionRequiresOtherText(minorSlugs: string[]): boolean {
  return minorSlugs.some((slug) => isOtherMinor(slug));
}

export function validateCategorySelection(
  selection: CategorySelection,
  options?: { requireMinors?: boolean }
): string | null {
  const requireMinors = options?.requireMinors !== false;
  const majors = uniqueSlugs(selection.majorSlugs);
  const minors = uniqueSlugs(selection.minorSlugs);

  if (requireMinors && majors.length === 0) {
    return "大カテゴリを選択してください";
  }
  if (requireMinors && minors.length === 0) {
    return "小カテゴリを選択してください";
  }

  for (const slug of majors) {
    if (!MAJOR_BY_SLUG.has(slug)) return "大カテゴリの指定が正しくありません";
  }
  for (const slug of minors) {
    const minor = MINOR_BY_SLUG.get(slug);
    if (!minor) return "小カテゴリの指定が正しくありません";
    if (majors.length > 0 && !majors.includes(minor.majorSlug)) {
      return "小カテゴリは、選んだ大カテゴリの中から選んでください";
    }
  }

  if (requireMinors) {
    for (const majorSlug of majors) {
      const major = MAJOR_BY_SLUG.get(majorSlug);
      const hasMinor = Boolean(
        major?.minors.some((minor) => minors.includes(minor.slug))
      );
      if (!hasMinor) {
        return `「${major?.name || majorSlug}」の小カテゴリを選択してください`;
      }
    }
  }

  if (selectionRequiresOtherText(minors) && !selection.otherText.trim()) {
    return "「その他」を選んだ場合は、内容を記入してください";
  }
  return null;
}

export function majorsFromMinors(minorSlugs: string[]): string[] {
  const majors: string[] = [];
  for (const slug of uniqueSlugs(minorSlugs)) {
    const minor = MINOR_BY_SLUG.get(slug);
    if (minor && !majors.includes(minor.majorSlug)) majors.push(minor.majorSlug);
  }
  return majors;
}

export function normalizeCategorySelection(selection: CategorySelection): CategorySelection {
  const minorSlugs = uniqueSlugs(selection.minorSlugs).filter((slug) => MINOR_BY_SLUG.has(slug));
  const majorFromMinors = majorsFromMinors(minorSlugs);
  const majorSlugs = uniqueSlugs([...selection.majorSlugs, ...majorFromMinors]).filter((slug) =>
    MAJOR_BY_SLUG.has(slug)
  );
  return {
    majorSlugs,
    minorSlugs,
    otherText: selectionRequiresOtherText(minorSlugs) ? selection.otherText.trim() : "",
  };
}

export function formatCategoryLabels(input: {
  major_slugs?: string[] | null;
  minor_slugs?: string[] | null;
  category_other_text?: string | null;
  fallbackName?: string | null;
}): string[] {
  const minors = uniqueSlugs(input.minor_slugs);
  if (minors.length > 0) {
    return minors.map((slug) => {
      const minor = MINOR_BY_SLUG.get(slug);
      if (!minor) return slug;
      if (isOtherMinor(slug) && input.category_other_text?.trim()) {
        return `${minor.name}（${input.category_other_text.trim()}）`;
      }
      return minor.name;
    });
  }
  const majors = uniqueSlugs(input.major_slugs);
  if (majors.length > 0) {
    return majors.map((slug) => MAJOR_BY_SLUG.get(slug)?.name || slug);
  }
  return input.fallbackName ? [input.fallbackName] : [];
}

export function primaryCategoryColor(majorSlugs?: string[] | null, fallback = "#9333ea"): string {
  const first = uniqueSlugs(majorSlugs)[0];
  return (first && MAJOR_BY_SLUG.get(first)?.color) || fallback;
}

export function seminarVisibleForMajors(
  seminar: { id?: string | null; major_slugs?: string[] | null },
  personMajors: string[] | null | undefined
): boolean {
  if (seminar.id === MOCK_SEMINAR_ID) return true;
  const selected = uniqueSlugs(personMajors);
  if (selected.length === 0) return true;
  const majors = uniqueSlugs(seminar.major_slugs);
  if (majors.length === 0) return true;
  return majors.some((slug) => selected.includes(slug));
}

export function minorsOverlap(a: string[] | null | undefined, b: string[] | null | undefined): boolean {
  const right = new Set(uniqueSlugs(b));
  return uniqueSlugs(a).some((slug) => right.has(slug));
}

export const LEGACY_CATEGORY_MAP: Record<
  string,
  { majorSlugs: string[]; minorSlugs: string[] }
> = {
  management: { majorSlugs: ["major-business"], minorSlugs: ["strategy"] },
  marketing: { majorSlugs: ["major-marketing"], minorSlugs: ["marketing"] },
  technique: { majorSlugs: ["major-technique"], minorSlugs: ["cut"] },
  consulting: { majorSlugs: ["major-hospitality"], minorSlugs: ["counseling"] },
  leadership: { majorSlugs: ["major-people"], minorSlugs: ["management"] },
  retail: { majorSlugs: ["major-marketing"], minorSlugs: ["sales"] },
  startup: { majorSlugs: ["major-business"], minorSlugs: ["startup"] },
  other: { majorSlugs: ["major-lifestyle"], minorSlugs: [OTHER_MINOR_SLUG] },
};
