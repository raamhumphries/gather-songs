-- ============================================================
-- GATHER SONGS — Migration 025  (v0.11.118)
-- FEATURE: an open call on a song ("קול קורא")
-- ============================================================
--
-- WHY (operator's pick #7, 2026-10-21):
--   The song's owner says who they're looking for on this song
--   ("מחפש/ת זמר/ת לשיר הזה"). It shows on the song page, on the song
--   cards (with a filter on /songs) and, for people whose expertise
--   matches, on their dashboard.
--
-- WHAT THIS DOES (one transaction — all or nothing):
--   1. `songs.open_call_roles` TEXT[] — 1 to 3 roles, picked from the
--      profile expertise list (the same words as partner search).
--      NULL = no open call.
--   2. `songs.open_call_note`  TEXT, at most 200 characters (optional).
--   3. `songs.open_call_at`    TIMESTAMPTZ — when the call was published
--      (newest first in lists).
--   4. An index for "songs with an open call", newest first, and one for
--      "open calls for my roles" (array overlap).
--
-- PERMISSIONS: nothing new. The columns sit on `songs`, whose existing
--   policies let anyone read a public song and only its owner update it;
--   the table-level grants (schema.sql) cover new columns.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, whenever convenient. The app works
--   before it runs: the open call is simply not offered yet.
--   Guide: docs/operator-tasks/OT-12-run-m025.md
--
-- IDEMPOTENT: yes — ADD COLUMN IF NOT EXISTS (the checks ride on the
--   columns), CREATE INDEX IF NOT EXISTS.
-- ============================================================

BEGIN;

ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS open_call_roles TEXT[]
    CHECK (open_call_roles IS NULL OR cardinality(open_call_roles) BETWEEN 1 AND 3);

ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS open_call_note TEXT
    CHECK (open_call_note IS NULL OR char_length(open_call_note) <= 200);

ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS open_call_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_songs_open_call_at
  ON public.songs (open_call_at DESC) WHERE open_call_roles IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_songs_open_call_roles
  ON public.songs USING GIN (open_call_roles);

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration (optional)
-- ============================================================
-- Three rows: open_call_at | timestamp with time zone,
--             open_call_note | text, open_call_roles | ARRAY
--   SELECT column_name, data_type
--   FROM information_schema.columns
--   WHERE table_schema = 'public' AND table_name = 'songs'
--     AND column_name LIKE 'open_call_%'
--   ORDER BY column_name;
