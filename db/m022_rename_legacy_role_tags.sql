-- ============================================================
-- GATHER SONGS — Migration 022  (v0.11.94)
-- CLEANUP (optional): rewrite six role / expertise names that the
-- Hebrew copy review corrected, in the rows that already store them.
-- ============================================================
--
-- WHY (operator task OT-9 — optional):
--   v0.11.94 fixed role names that weren't real Hebrew:
--     ערכאי/ת → מעבד/ת          תופף/ת → מתופף/ת
--     שותפ/ה לכתיבה → שותף/ה לכתיבה   מצלם/ת קליפ → צלם/ת קליפ
--     בוקר/ת הופעות → סוכן/ת הופעות    מנגן/ית תווים → מנגן/ת מתווים
--   The same strings are DATA: profile expertise / looking-for tags,
--   production-checklist roles and (after m021) version-credit roles.
--   The app already shows and filters the old spellings as the new ones
--   (LEGACY_TAG_ALIASES in src/lib/constants.ts), so nothing is broken
--   without this file. Running it just makes the stored data match, so
--   the aliases could one day be removed.
--
-- WHAT THIS DOES (one transaction — all or nothing):
--   For each old → new pair:
--     - profile tags: rename; when a profile already has the new tag
--       too, the old row is deleted instead (the tables are
--       UNIQUE(profile_id, tag));
--     - checklist roles: rename;
--     - version-credit roles: rename, only if m021 has run.
--   Profiles edited since v0.11.94 already saved the new spelling.
--
-- IDEMPOTENT: yes — re-running finds nothing left to change.
-- Guide: docs/operator-tasks/OT-9-run-m022.md
-- ============================================================

BEGIN;

DO $$
DECLARE
  -- old spelling → new spelling (keep in sync with LEGACY_TAG_ALIASES)
  pairs TEXT[][] := ARRAY[
    ['ערכאי/ת',        'מעבד/ת'],
    ['תופף/ת',         'מתופף/ת'],
    ['שותפ/ה לכתיבה',  'שותף/ה לכתיבה'],
    ['מצלם/ת קליפ',    'צלם/ת קליפ'],
    ['בוקר/ת הופעות',  'סוכן/ת הופעות'],
    ['מנגן/ית תווים',  'מנגן/ת מתווים']
  ];
  old_tag TEXT;
  new_tag TEXT;
BEGIN
  FOR i IN 1 .. array_length(pairs, 1) LOOP
    old_tag := pairs[i][1];
    new_tag := pairs[i][2];

    -- Expertise tags: drop the old row where the profile already has the
    -- new one (UNIQUE(profile_id, tag)), then rename the rest.
    DELETE FROM public.profile_expertise_tags t
    WHERE t.tag = old_tag
      AND EXISTS (SELECT 1 FROM public.profile_expertise_tags n WHERE n.profile_id = t.profile_id AND n.tag = new_tag);
    UPDATE public.profile_expertise_tags SET tag = new_tag WHERE tag = old_tag;

    -- Looking-for tags: same two steps.
    DELETE FROM public.profile_looking_for_tags t
    WHERE t.tag = old_tag
      AND EXISTS (SELECT 1 FROM public.profile_looking_for_tags n WHERE n.profile_id = t.profile_id AND n.tag = new_tag);
    UPDATE public.profile_looking_for_tags SET tag = new_tag WHERE tag = old_tag;

    -- Checklist roles.
    UPDATE public.song_production_checklist SET role = new_tag WHERE role = old_tag;

    -- Version-credit roles (only when m021 has created the table).
    IF to_regclass('public.song_version_credits') IS NOT NULL THEN
      EXECUTE 'UPDATE public.song_version_credits SET role = $1 WHERE role = $2' USING new_tag, old_tag;
    END IF;
  END LOOP;
END
$$;

COMMIT;

-- ============================================================
-- VERIFICATION — the editor shows this last result: one row, 0.
-- ============================================================
SELECT
  (SELECT COUNT(*) FROM public.profile_expertise_tags   WHERE tag  IN ('ערכאי/ת','תופף/ת','שותפ/ה לכתיבה','מצלם/ת קליפ','בוקר/ת הופעות','מנגן/ית תווים'))
+ (SELECT COUNT(*) FROM public.profile_looking_for_tags WHERE tag  IN ('ערכאי/ת','תופף/ת','שותפ/ה לכתיבה','מצלם/ת קליפ','בוקר/ת הופעות','מנגן/ית תווים'))
+ (SELECT COUNT(*) FROM public.song_production_checklist WHERE role IN ('ערכאי/ת','תופף/ת','שותפ/ה לכתיבה','מצלם/ת קליפ','בוקר/ת הופעות','מנגן/ית תווים'))
  AS old_spellings_left;
