-- ============================================================
-- GATHER SONGS — Migration 037  (v0.11.149)
-- FEATURE: a description for uploaded images, for screen readers (A11Y-1).
-- ============================================================
--
-- WHY (the operator, 2026-12-18): "משתמש שמעלה תמונה חייב לכתוב לה תיאור?
--   אם לא אז איך יכול להיות שאנחנו עומדים בתנאי נגישות?" — and then
--   "בוא נתקן את בעיית הנגישות של התמונות".
--   No upload form asked what is in the picture, so a screen reader heard
--   only the song's title or the person's name — or nothing. WCAG 2.1
--   1.1.1 (Non-text Content, level A) wants a text alternative that serves
--   the picture's purpose. The axe sweep (v0.11.107) could not catch this:
--   it checks that `alt` exists, not what it says. Plan:
--   docs/operational/deferred-work.md → A11Y-1.
--
-- WHAT THIS DOES (one transaction — all or nothing):
--   1. `songs.cover_alt`      — the uploaded cover's description.
--      `profiles.avatar_alt`  — the profile photo's description.
--      `profiles.cover_alt`   — the profile banner's description.
--      All TEXT NULL (not mandatory — a forced field gets "תמונה" typed
--      into it), each CHECK ≤ 300 characters.
--   2. `profiles` is writable per column since m034 (Convention #29): a
--      new column is NOT writable by members until it is granted, and the
--      profile form sends every field in ONE update — without this grant
--      the whole save would fail with 42501. So: GRANT UPDATE on the two
--      new columns. `songs` keeps its table-wide grant; nothing to add.
--
-- SAFE TO RE-RUN: ADD COLUMN IF NOT EXISTS, each constraint added only if
-- it is not there yet (a DO block, as in m034), GRANT is idempotent (checked by
-- src/test/migration-idempotency.test.ts). No existing data changes.
-- The app works before it runs: the forms show the field and the pages
-- read the descriptions only once the columns exist.
--
-- m034 RE-RUN: not needed after this file. If m034 is ever re-run, it
-- rebuilds the grant list from every column of `profiles` and keeps these
-- two (they are not on its protected list) — still correct.
--
-- REVERSIBLE:
--   ALTER TABLE public.songs DROP COLUMN IF EXISTS cover_alt;
--   ALTER TABLE public.profiles DROP COLUMN IF EXISTS avatar_alt;
--   ALTER TABLE public.profiles DROP COLUMN IF EXISTS cover_alt;
-- ============================================================

BEGIN;

-- ─── 1. The columns ──────────────────────────────────────────
ALTER TABLE public.songs    ADD COLUMN IF NOT EXISTS cover_alt  TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_alt TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS cover_alt  TEXT;

-- The length limits, each added once (a guarded block, as in m034).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conname = 'songs_cover_alt_length' AND conrelid = 'public.songs'::regclass) THEN
    ALTER TABLE public.songs ADD CONSTRAINT songs_cover_alt_length
      CHECK (cover_alt IS NULL OR char_length(cover_alt) <= 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conname = 'profiles_avatar_alt_length' AND conrelid = 'public.profiles'::regclass) THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_avatar_alt_length
      CHECK (avatar_alt IS NULL OR char_length(avatar_alt) <= 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conname = 'profiles_cover_alt_length' AND conrelid = 'public.profiles'::regclass) THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_cover_alt_length
      CHECK (cover_alt IS NULL OR char_length(cover_alt) <= 300);
  END IF;
END
$$;

-- ─── 2. Members may write the two profile columns (Convention #29) ──
GRANT UPDATE (avatar_alt, cover_alt) ON public.profiles TO authenticated;

COMMIT;

-- ============================================================
-- VERIFICATION — the editor shows the result of this last query:
--   songs.cover_alt            | exists
--   profiles.avatar_alt        | exists
--   profiles.cover_alt         | exists
--   avatar_alt writable        | true
--   cover_alt writable         | true
-- An empty value in a row means the query is wrong, not the database.
-- ============================================================
SELECT 'songs.cover_alt' AS item,
       (SELECT 'exists' FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'songs' AND column_name = 'cover_alt') AS result
UNION ALL
SELECT 'profiles.avatar_alt',
       (SELECT 'exists' FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'avatar_alt')
UNION ALL
SELECT 'profiles.cover_alt',
       (SELECT 'exists' FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'cover_alt')
UNION ALL
SELECT 'avatar_alt writable',
       (SELECT (COUNT(*) > 0)::TEXT FROM information_schema.column_privileges
         WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'avatar_alt'
           AND grantee = 'authenticated' AND privilege_type = 'UPDATE')
UNION ALL
SELECT 'cover_alt writable',
       (SELECT (COUNT(*) > 0)::TEXT FROM information_schema.column_privileges
         WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'cover_alt'
           AND grantee = 'authenticated' AND privilege_type = 'UPDATE');
