-- ============================================================
-- GATHER SONGS — Migration 024  (v0.11.116)
-- FEATURE: a short "about me" line + "open to collaborate" on profiles
-- ============================================================
--
-- WHY (operator requests, 2026-10-21):
--   * "קצת עליי" (status-board U-7): a short line under the name on the
--     profile, asked for when a new member arrives and in the editor.
--     The long "About" (`bio`) stays as it is.
--   * "פתוח/ה לשיתוף פעולה" (proposal #6): a switch on the profile that
--     shows on cards and in partner search — who is available now.
--
-- WHAT THIS DOES (one transaction — all or nothing):
--   1. `profiles.tagline` TEXT, at most 120 characters (NULL = none).
--   2. `profiles.open_to_collab` BOOLEAN NOT NULL DEFAULT FALSE.
--   3. A partial index for "only people open to collaborate".
--
-- PERMISSIONS: nothing new. Both columns sit on `profiles`, whose
--   existing policies already let anyone read a profile and only its
--   owner update it; the table-level grants (schema.sql) cover new
--   columns.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, whenever convenient. The app works
--   before it runs: the two fields are simply not offered yet.
--   Guide: docs/operator-tasks/OT-11-run-m024.md
--
-- IDEMPOTENT: yes — ADD COLUMN IF NOT EXISTS (the length check rides on
--   the column), CREATE INDEX IF NOT EXISTS.
-- ============================================================

BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS tagline TEXT
    CHECK (tagline IS NULL OR char_length(tagline) <= 120);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS open_to_collab BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_profiles_open_to_collab
  ON public.profiles (id) WHERE open_to_collab;

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration (optional)
-- ============================================================
-- Two rows: tagline | text | YES, open_to_collab | boolean | NO
--   SELECT column_name, data_type, is_nullable
--   FROM information_schema.columns
--   WHERE table_schema = 'public' AND table_name = 'profiles'
--     AND column_name IN ('tagline', 'open_to_collab')
--   ORDER BY column_name DESC;
