-- ============================================================
-- GATHER SONGS — Migration 005
-- FEATURE: allow generic file attachments on song suggestions
-- ============================================================
--
-- WHY:
--   Suggestions/comments should support file uploads, not just text.
--   Audio attachments map to the existing 'audio' enum value and video
--   to 'video', but text documents / PDFs / other files had no value.
--   We add a generic 'file' value to suggestion_type_enum.
--
-- WHAT THIS DOES:
--   Adds the enum value 'file' to public.suggestion_type_enum.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, for every existing environment.
--   New environments get it from db/schema.sql.
--
-- IMPORTANT:
--   `ALTER TYPE ... ADD VALUE` must NOT run inside a transaction block,
--   so this file intentionally has NO BEGIN/COMMIT. Run it on its own.
--
-- IDEMPOTENT: Yes (ADD VALUE IF NOT EXISTS — PostgreSQL 12+; Supabase is 15+).
-- REVERSIBLE: No — PostgreSQL cannot drop a single enum value.
-- ============================================================

ALTER TYPE public.suggestion_type_enum ADD VALUE IF NOT EXISTS 'file';

-- VERIFICATION
SELECT enumlabel
FROM pg_enum
WHERE enumtypid = 'public.suggestion_type_enum'::regtype
ORDER BY enumsortorder;
-- Expect: text, audio, video, link, file
