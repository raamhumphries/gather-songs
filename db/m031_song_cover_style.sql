-- ============================================================
-- GATHER SONGS — Migration 031  (v0.11.133)
-- FEATURE: the owner picks the song's generated cover (CV-2)
-- ============================================================
--
-- WHY (operator, 2026-11-21):
--   Since v0.11.132 every song without an uploaded image shows a
--   generated cover: the genre picks the colour family, the song id picks
--   one of nine styles (src/lib/covers). The operator approved it live and
--   asked for stage 2 — the song's owner may choose the style and
--   "shuffle" it; the colour always stays with the genre.
--   Design: docs/design/song-covers.md §2.
--
-- WHAT THIS DOES (one transaction — all or nothing):
--   1. `songs.cover_style`   TEXT — one of the nine style keys, or NULL
--      (NULL = automatic, picked from the song id as before).
--   2. `songs.cover_variant` INTEGER, default 0 — how many times the owner
--      pressed "shuffle" (0 = the song's own cover).
--   No colour column — on purpose.
--
-- PERMISSIONS: nothing new. The columns sit on `songs`, whose existing
--   policies let anyone read a public song and only its OWNER update it
--   (`songs_update_own`); the table-level grants cover new columns.
--   m009's trigger only guards created_at / owner_id.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, whenever convenient. The site works
--   before it runs: the picker is simply not shown and every cover stays
--   automatic. Guide: docs/operator-tasks/OT-18-run-m031.md
--
-- IDEMPOTENT: yes — ADD COLUMN IF NOT EXISTS (the checks ride on the
--   columns).
-- ============================================================

BEGIN;

ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS cover_style TEXT
    CHECK (cover_style IS NULL OR cover_style IN (
      'radial', 'lissajous', 'strings', 'piano', 'staff',
      'landscape', 'ripples', 'vu', 'bauhaus'
    ));

ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS cover_variant INTEGER NOT NULL DEFAULT 0
    CHECK (cover_variant >= 0 AND cover_variant <= 100000);

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration (optional)
-- ============================================================
-- Two rows: cover_style | text | YES, cover_variant | integer | NO
--   SELECT column_name, data_type, is_nullable
--   FROM information_schema.columns
--   WHERE table_schema = 'public' AND table_name = 'songs'
--     AND column_name LIKE 'cover_%'
--   ORDER BY column_name;
