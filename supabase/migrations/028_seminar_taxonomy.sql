-- 二階層カテゴリ（大カテゴリ / 小カテゴリ）と、その他の自由記述。
-- 既存の categories 行と seminars.category_id は残す。本番講習は削除しない。

ALTER TABLE seminars
  ADD COLUMN IF NOT EXISTS major_slugs TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS minor_slugs TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS category_other_text TEXT;

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS major_slugs TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS minor_slugs TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS category_other_text TEXT;

CREATE INDEX IF NOT EXISTS idx_seminars_major_slugs ON seminars USING GIN (major_slugs);
CREATE INDEX IF NOT EXISTS idx_seminars_minor_slugs ON seminars USING GIN (minor_slugs);

INSERT INTO categories (name, slug, description, color, icon, sort_order) VALUES
  ('経営・ビジネス系', 'major-business', '経営戦略・財務・開業など', '#dc2626', 'TrendingUp', 101),
  ('集客・マーケティング系', 'major-marketing', '集客・SNS・WEB・販促など', '#ea580c', 'Megaphone', 102),
  ('人材・組織系', 'major-people', 'マネジメント・採用・育成など', '#ca8a04', 'Users', 103),
  ('接客・コミュニケーション系', 'major-hospitality', '接客・カウンセリング・対話など', '#16a34a', 'MessageCircle', 104),
  ('健康・美容知識系', 'major-health', '栄養・美容知識・健康管理など', '#0891b2', 'Heart', 105),
  ('デジタル・クリエイティブ系', 'major-digital', 'AI・IT・写真・デザインなど', '#7c3aed', 'Monitor', 106),
  ('自己成長・ライフスタイル系', 'major-lifestyle', 'マインド・キャリア・その他特別講習', '#9333ea', 'Sparkles', 107),
  ('美容技術系', 'major-technique', 'カット・カラー・ネイル・エステなど', '#111827', 'Scissors', 108)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  color = EXCLUDED.color,
  icon = EXCLUDED.icon,
  sort_order = EXCLUDED.sort_order;

-- 旧カテゴリから大/小へ寄せる。タイトルで明らかなものは上書きする。
UPDATE seminars s
SET
  major_slugs = mapped.major_slugs,
  minor_slugs = mapped.minor_slugs,
  category_other_text = mapped.other_text,
  category_id = COALESCE(
    (SELECT c.id FROM categories c WHERE c.slug = mapped.major_slugs[1]),
    s.category_id
  )
FROM (
  SELECT
    seminars.id,
    CASE
      WHEN seminars.title ILIKE '%ホットペッパー%' THEN ARRAY['major-marketing']
      WHEN seminars.title ILIKE '%AI時代%' THEN ARRAY['major-digital']
      WHEN seminars.title ILIKE '%伝え方%' THEN ARRAY['major-hospitality']
      WHEN seminars.title ILIKE '%身体の法則%' THEN ARRAY['major-health']
      WHEN seminars.title ILIKE '%人間分類学%' THEN ARRAY['major-people', 'major-hospitality']
      WHEN seminars.title ILIKE '%自分時間%' THEN ARRAY['major-business', 'major-lifestyle']
      WHEN seminars.title ILIKE '%テスト%' THEN ARRAY['major-lifestyle']
      WHEN old.slug = 'management' THEN ARRAY['major-business']
      WHEN old.slug = 'marketing' THEN ARRAY['major-marketing']
      WHEN old.slug = 'technique' THEN ARRAY['major-technique']
      WHEN old.slug = 'consulting' THEN ARRAY['major-hospitality']
      WHEN old.slug = 'leadership' THEN ARRAY['major-people']
      WHEN old.slug = 'retail' THEN ARRAY['major-marketing']
      WHEN old.slug = 'startup' THEN ARRAY['major-business']
      WHEN old.slug = 'other' THEN ARRAY['major-lifestyle']
      ELSE ARRAY[]::TEXT[]
    END AS major_slugs,
    CASE
      WHEN seminars.title ILIKE '%ホットペッパー%' THEN ARRAY['web']
      WHEN seminars.title ILIKE '%AI時代%' THEN ARRAY['ai']
      WHEN seminars.title ILIKE '%伝え方%' THEN ARRAY['communication']
      WHEN seminars.title ILIKE '%身体の法則%' THEN ARRAY['body-care']
      WHEN seminars.title ILIKE '%人間分類学%' THEN ARRAY['team-building', 'communication']
      WHEN seminars.title ILIKE '%自分時間%' THEN ARRAY['strategy', 'time-management']
      WHEN seminars.title ILIKE '%テスト%' THEN ARRAY['other-special']
      WHEN old.slug = 'management' THEN ARRAY['strategy']
      WHEN old.slug = 'marketing' THEN ARRAY['marketing']
      WHEN old.slug = 'technique' THEN ARRAY['cut']
      WHEN old.slug = 'consulting' THEN ARRAY['counseling']
      WHEN old.slug = 'leadership' THEN ARRAY['management']
      WHEN old.slug = 'retail' THEN ARRAY['sales']
      WHEN old.slug = 'startup' THEN ARRAY['startup']
      WHEN old.slug = 'other' THEN ARRAY['other-special']
      ELSE ARRAY[]::TEXT[]
    END AS minor_slugs,
    CASE
      WHEN seminars.title ILIKE '%テスト%' OR old.slug = 'other' THEN seminars.title
      ELSE seminars.category_other_text
    END AS other_text
  FROM seminars
  LEFT JOIN categories old ON old.id = seminars.category_id
) mapped
WHERE s.id = mapped.id
  AND COALESCE(array_length(s.major_slugs, 1), 0) = 0;
