-- ============================================================
-- GATHER SONGS — Migration 004
-- FEATURE: store song lyrics ("the words") on a song
-- ============================================================
--
-- WHY:
--   The upload/edit flow needs to let creators attach the written
--   lyrics of a song (especially for song_type = 'lyrics_only', but
--   useful for 'complete_song' too). There was no column for it.
--
-- WHAT THIS DOES:
--   Adds a nullable TEXT column `lyrics` to public.songs.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, for every existing environment.
--   New environments get it from db/schema.sql.
--
-- IDEMPOTENT: Yes (ADD COLUMN IF NOT EXISTS).
-- REVERSIBLE: Yes — `ALTER TABLE songs DROP COLUMN lyrics;` (data loss).
-- ============================================================

BEGIN;

ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS lyrics TEXT;

COMMENT ON COLUMN public.songs.lyrics IS 'Plain-text lyrics of the song (optional).';

COMMIT;

-- VERIFICATION
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'songs' AND column_name = 'lyrics';
-- Expect one row: lyrics | text
