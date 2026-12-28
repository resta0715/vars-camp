-- 旧カテゴリ（単階層）を新大カテゴリへ寄せてから削除する。講習行は消さない。

UPDATE seminars s
SET
  major_slugs = CASE
    WHEN COALESCE(array_length(s.major_slugs, 1), 0) > 0 THEN s.major_slugs
    WHEN old.slug = 'management' THEN ARRAY['major-business']
    WHEN old.slug = 'marketing' THEN ARRAY['major-marketing']
    WHEN old.slug = 'technique' THEN ARRAY['major-technique']
    WHEN old.slug = 'consulting' THEN ARRAY['major-hospitality']
    WHEN old.slug = 'leadership' THEN ARRAY['major-people']
    WHEN old.slug = 'retail' THEN ARRAY['major-marketing']
    WHEN old.slug = 'startup' THEN ARRAY['major-business']
    WHEN old.slug = 'other' THEN ARRAY['major-lifestyle']
    ELSE s.major_slugs
  END,
  minor_slugs = CASE
    WHEN COALESCE(array_length(s.minor_slugs, 1), 0) > 0 THEN s.minor_slugs
    WHEN old.slug = 'management' THEN ARRAY['strategy']
    WHEN old.slug = 'marketing' THEN ARRAY['marketing']
    WHEN old.slug = 'technique' THEN ARRAY['cut']
    WHEN old.slug = 'consulting' THEN ARRAY['counseling']
    WHEN old.slug = 'leadership' THEN ARRAY['management']
    WHEN old.slug = 'retail' THEN ARRAY['sales']
    WHEN old.slug = 'startup' THEN ARRAY['startup']
    WHEN old.slug = 'other' THEN ARRAY['other-special']
    ELSE s.minor_slugs
  END,
  category_other_text = CASE
    WHEN old.slug = 'other' AND COALESCE(s.category_other_text, '') = '' THEN s.title
    ELSE s.category_other_text
  END
FROM categories old
WHERE s.category_id = old.id
  AND old.slug IN (
    'management', 'marketing', 'technique', 'consulting',
    'leadership', 'retail', 'startup', 'other'
  );

UPDATE seminars s
SET category_id = major.id
FROM categories major
WHERE major.slug = s.major_slugs[1]
  AND (
    s.category_id IS NULL
    OR s.category_id IN (
      SELECT id FROM categories
      WHERE slug IN (
        'management', 'marketing', 'technique', 'consulting',
        'leadership', 'retail', 'startup', 'other'
      )
    )
  )
  AND COALESCE(array_length(s.major_slugs, 1), 0) > 0;

UPDATE seminars
SET category_id = NULL
WHERE category_id IN (
  SELECT id FROM categories
  WHERE slug IN (
    'management', 'marketing', 'technique', 'consulting',
    'leadership', 'retail', 'startup', 'other'
  )
);

DELETE FROM categories
WHERE slug IN (
  'management', 'marketing', 'technique', 'consulting',
  'leadership', 'retail', 'startup', 'other'
);
