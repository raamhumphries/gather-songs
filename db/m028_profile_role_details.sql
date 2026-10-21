-- ============================================================
-- GATHER SONGS — Migration 028  (v0.11.124)
-- FEATURE: role-based profiles — the main role, professional details,
--          services
-- ============================================================
--
-- WHY (operator, 2026-10-21 — approved the role-based profile examples):
--   _"דוגמאות פרופילים לפי תפקיד נראה מעולה אתה יכול לעשות את זה?"_
--   Stage 1 (v0.11.123) orders the profile by the roles a person marked.
--   Stage 2 lets them say which role is the main one, and fill in the
--   professional details for their roles (voice type, instruments and
--   level, turnaround, studio, remote work…), shown as a facts strip at
--   the top of the profile. The service page (stage 2b) lists services.
--   All three columns are in this one file, so it's one SQL to run.
--
-- WHAT THIS DOES (one transaction — all or nothing):
--   1. `profiles.primary_role` TEXT — one of the person's expertise tags
--      (the app checks which); at most 60 characters. NULL = not chosen.
--   2. `profiles.role_details` JSONB — an object of switches and chosen
--      options (stable codes, never display text); at most 4000 bytes.
--   3. `profiles.services` JSONB — a list (stage 2b, v0.11.125); at most
--      20000 bytes.
--   4. Indexes for searching by them (stage 3): the main role, and a GIN
--      index on the details.
--
-- PERMISSIONS: nothing new. The columns sit on `profiles`, whose existing
--   policies already let anyone read a profile and only its owner update
--   it; the table-level grants (schema.sql) cover new columns.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, whenever convenient. The app works
--   before it runs: the profile keeps its stage-1 order and the editor
--   says the details are coming.
--   Guide: docs/operator-tasks/OT-15-run-m028.md
--
-- IDEMPOTENT: yes — ADD COLUMN IF NOT EXISTS (each check rides on its
--   column), CREATE INDEX IF NOT EXISTS.
-- ============================================================

BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS primary_role TEXT
    CHECK (primary_role IS NULL OR char_length(primary_role) <= 60);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role_details JSONB
    CHECK (role_details IS NULL
           OR (jsonb_typeof(role_details) = 'object' AND octet_length(role_details::text) <= 4000));

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS services JSONB
    CHECK (services IS NULL
           OR (jsonb_typeof(services) = 'array' AND octet_length(services::text) <= 20000));

CREATE INDEX IF NOT EXISTS idx_profiles_primary_role
  ON public.profiles (primary_role) WHERE primary_role IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_role_details
  ON public.profiles USING gin (role_details jsonb_path_ops) WHERE role_details IS NOT NULL;

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration (optional)
-- ============================================================
-- Three rows: primary_role | text, role_details | jsonb, services | jsonb
--   SELECT column_name, data_type
--   FROM information_schema.columns
--   WHERE table_schema = 'public' AND table_name = 'profiles'
--     AND column_name IN ('primary_role', 'role_details', 'services')
--   ORDER BY column_name;
