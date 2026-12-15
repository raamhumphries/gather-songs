-- Is m022 actually needed? READ ONLY.
-- The six real old spellings from m022, across all four tables it touches.
-- All zeros => nothing to rename => m022 can be skipped.
WITH old AS (
  SELECT unnest(ARRAY[
    'ערכאי/ת','תופף/ת','שותפ/ה לכתיבה','מצלם/ת קליפ','בוקר/ת הופעות','מנגן/ית תווים'
  ]) AS tag
)
SELECT 'profile_expertise_tags' AS source, count(*) AS rows_to_rename
  FROM public.profile_expertise_tags t WHERE t.tag IN (SELECT tag FROM old)
UNION ALL
SELECT 'profile_looking_for_tags', count(*)
  FROM public.profile_looking_for_tags t WHERE t.tag IN (SELECT tag FROM old)
UNION ALL
SELECT 'song_production_checklist.role', count(*)
  FROM public.song_production_checklist t WHERE t.role IN (SELECT tag FROM old)
UNION ALL
SELECT 'song_version_credits.role', count(*)
  FROM public.song_version_credits t WHERE t.role IN (SELECT tag FROM old)
ORDER BY 1;

-- If the last line errors with "relation song_version_credits does not
-- exist", m021 has not been run yet — run it first, then re-run this.
-- m022 itself guards that table with to_regclass, so it is safe either way.
